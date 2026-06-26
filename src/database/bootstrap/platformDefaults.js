import { Op } from "sequelize";
import { sequelize } from "../../config/database.js";
import {
  BusinessInstitute,
  BusinessSetting,
  Institute,
  Role,
  Terminal,
  User,
  UsersInstituteMap
} from "../../models/index.js";
import { crudService } from "../../modules/crud/services/crudService.js";
import { ROLE_NAMES } from "../../common/constants/roles.js";
import { LMS_BUSINESS_SETTING_NAMES } from "./data/defaultLmsBusinessSettings.js";
import { seedDefaultBusinessSettings } from "./seedDefaultBusinessSettings.js";
import { syncLmsConfigToBusinessInstitute } from "../../integrations/lms/settings/syncLmsConfigToBusinessInstitute.js";

const DEFAULT_INSTITUTE_NAME = "Default institute";
const DEFAULT_TERMINAL_NAME = "Default terminal";
const BOOTSTRAP_USER_ID = 1;

const auditFields = (userId = BOOTSTRAP_USER_ID) => {
  const now = new Date();
  return {
    createdat: now,
    lastmodifiedat: now,
    createdby: userId,
    lastmodifiedby: userId
  };
};

const resolveBootstrapAuth = async () => {
  const user = await User.findByPk(BOOTSTRAP_USER_ID, { attributes: ["id", "role_id", "username"] });
  if (!user) {
    throw new Error("Bootstrap user (id=1) not found. Run core master data seed first.");
  }
  return {
    userid: user.id,
    role_id: user.role_id,
    username: user.username
  };
};

const ensureDefaultInstitute = async (transaction) => {
  let defaultInstitute = await Institute.findOne({
    where: { id: 1 },
    transaction
  });

  if (!defaultInstitute) {
    defaultInstitute = await Institute.create(
      {
        id: 1,
        name: DEFAULT_INSTITUTE_NAME,
        status: true,
        ...auditFields()
      },
      { transaction }
    );
  } else if (defaultInstitute.name !== DEFAULT_INSTITUTE_NAME) {
    await defaultInstitute.update(
      {
        name: DEFAULT_INSTITUTE_NAME,
        lastmodifiedat: new Date(),
        lastmodifiedby: BOOTSTRAP_USER_ID
      },
      { transaction }
    );
  }

  return Number(defaultInstitute.id);
};

const ensureUsersInstituteMap = async (instituteId, transaction) => {
  const existing = await UsersInstituteMap.findOne({
    where: {
      users_id: BOOTSTRAP_USER_ID,
      institute_id: instituteId
    },
    transaction
  });

  if (existing) {
    return existing;
  }

  return UsersInstituteMap.create(
    {
      users_id: BOOTSTRAP_USER_ID,
      institute_id: instituteId,
      ...auditFields()
    },
    { transaction }
  );
};

const ensureLmsBusinessSettings = async (transaction) => {
  const queryInterface = sequelize.getQueryInterface();
  return seedDefaultBusinessSettings(queryInterface, {
    userId: BOOTSTRAP_USER_ID,
    transaction
  });
};

/**
 * Ensures businessinstitute rows exist for all LMS settings on a terminal.
 * Needed when settings were bootstrapped after the terminal already existed.
 */
const ensureLmsBusinessInstituteMappings = async (instituteId, terminalId, transaction) => {
  const settings = await BusinessSetting.findAll({
    where: { status: true, name: LMS_BUSINESS_SETTING_NAMES },
    transaction
  });

  let created = 0;
  for (const setting of settings) {
    const [, wasCreated] = await BusinessInstitute.findOrCreate({
      where: {
        business_id: setting.id,
        institute_id: instituteId,
        terminal_id: terminalId
      },
      defaults: {
        value: setting.value ?? "",
        ...auditFields()
      },
      transaction
    });
    if (wasCreated) {
      created += 1;
    }
  }
  return created;
};

const ensureDefaultTerminalViaCrud = async (instituteId, auth) => {
  const existing = await Terminal.findOne({
    where: {
      institute_id: instituteId,
      name: { [Op.eq]: DEFAULT_TERMINAL_NAME }
    }
  });

  if (existing) {
    return { created: false, terminalId: existing.id };
  }

  const created = await crudService.create({
    tableName: "terminal",
    payload: {
      institute_id: instituteId,
      name: DEFAULT_TERMINAL_NAME
    },
    auth
  });

  return { created: true, terminalId: created?.id };
};

/**
 * Idempotent platform bootstrap: default institute, LMS business settings (SIP+NCIP),
 * user map, default terminal via CRUD, businessinstitute mappings, legacy lmsconfig sync.
 */
export const runPlatformBootstrap = async ({ logger = console } = {}) => {
  const auth = await resolveBootstrapAuth();
  const role = await Role.findByPk(auth.role_id);
  if (!role?.issuperadmin && role?.name !== ROLE_NAMES.SUPERADMIN) {
    throw new Error("Bootstrap user must be Superadmin to create default terminal via CRUD.");
  }

  let defaultInstituteId;
  let mappingCreated = 0;
  let lmsSyncUpdated = 0;

  await sequelize.transaction(async (transaction) => {
    defaultInstituteId = await ensureDefaultInstitute(transaction);
    await ensureUsersInstituteMap(defaultInstituteId, transaction);
    const settingsInserted = await ensureLmsBusinessSettings(transaction);

    logger.log?.(
      `Platform bootstrap (DB): institute_id=${defaultInstituteId}, ` +
        `businesssettings inserted: [${settingsInserted.join(", ") || "none — already present"}]`
    );
  });

  const terminalResult = await ensureDefaultTerminalViaCrud(defaultInstituteId, auth);

  await sequelize.transaction(async (transaction) => {
    mappingCreated = await ensureLmsBusinessInstituteMappings(
      defaultInstituteId,
      terminalResult.terminalId,
      transaction
    );
    const syncResult = await syncLmsConfigToBusinessInstitute({ transaction });
    lmsSyncUpdated = syncResult.updated;
  });

  logger.log?.(
    terminalResult.created
      ? `Platform bootstrap: default terminal created (id=${terminalResult.terminalId}) via CRUD`
      : `Platform bootstrap: default terminal already exists (id=${terminalResult.terminalId})`
  );
  logger.log?.(
    `Platform bootstrap: businessinstitute mappings created=${mappingCreated}, lmsconfig sync updates=${lmsSyncUpdated}`
  );

  return {
    defaultInstituteId,
    terminalId: terminalResult.terminalId,
    terminalCreated: terminalResult.created,
    businessInstituteMappingsCreated: mappingCreated,
    lmsConfigSyncUpdates: lmsSyncUpdated
  };
};
