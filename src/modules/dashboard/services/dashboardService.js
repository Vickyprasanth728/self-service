import { fn, col, literal, Op, QueryTypes } from "sequelize";
import { sequelize } from "../../../config/database.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";
import { Institute, Role, Transaction, UsersInstituteMap } from "../../../models/index.js";
import { lmsService } from "../../lms/services/lmsService.js";
import {
  formatDashboardDueDate,
  formatDayLabel,
  formatHourLabel,
  formatIstDateTime,
  resolveDashboardDateRange
} from "../utils/dateRange.js";

const MAX_RECENT_LIMIT = 50;
const DEFAULT_RECENT_LIMIT = 10;
const BUSINESS_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
const SUCCESS_STATUSES = ["issue", "return", "renew"];
const SUCCESS_STATUS_WHERE = { [Op.in]: SUCCESS_STATUSES };
const PROFILE_CACHE_TTL_MS = 5 * 60 * 1000;
const PROFILE_LOOKUP_TIMEOUT_MS = 3500;
const patronProfileCache = new Map();

const extractPatronProfile = (result) => {
  if (!result?.status) {
    return null;
  }

  return {
    name: String(result.name || "").trim(),
    department: String(result.department || "").trim(),
    photo: result.photo || null
  };
};

const toNumber = (value) => Number(value ?? 0);

const bucketGroupLiteral = (granularity) =>
  literal(granularity === "hour" ? "HOUR(createdat)" : "DATE(createdat)");

const normalizeLimit = (value) => {
  const limit = Number(value ?? DEFAULT_RECENT_LIMIT);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_RECENT_LIMIT) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Invalid limit value. Allowed range: 1-${MAX_RECENT_LIMIT}`
    });
  }
  return limit;
};

const buildScopeWhere = ({ instituteIds, terminalId, from, to }) => {
  const where = {
    institute_id: instituteIds.length === 1 ? instituteIds[0] : {
      [Op.in]: instituteIds
    },
    createdat: {
      [Op.between]: [from, to]
    }
  };

  if (terminalId !== null && terminalId !== undefined && String(terminalId).trim() !== "") {
    where.terminal_id = Number(terminalId);
  }

  return where;
};

const buildSeries = ({ granularity, rows, statuses, from, to }) => {
  if (granularity === "hour") {
    const labels = BUSINESS_HOURS.map((hour) => formatHourLabel(hour));
    const series = Object.fromEntries(statuses.map((status) => [status, BUSINESS_HOURS.map(() => 0)]));

    rows.forEach((row) => {
      const hour = Number(row.bucket);
      const status = row.status;
      const index = BUSINESS_HOURS.indexOf(hour);
      if (index === -1 || !series[status]) {
        return;
      }
      series[status][index] = toNumber(row.count);
    });

    return { labels, series };
  }

  const bucketMap = new Map();
  rows.forEach((row) => {
    const key = formatDayLabel(row.bucket);
    if (!key) {
      return;
    }
    if (!bucketMap.has(key)) {
      bucketMap.set(key, Object.fromEntries(statuses.map((status) => [status, 0])));
    }
    bucketMap.get(key)[row.status] = toNumber(row.count);
  });

  const labels = [];
  const cursor = new Date(from);
  const end = new Date(to);
  while (cursor.getTime() <= end.getTime()) {
    labels.push(formatDayLabel(cursor));
    cursor.setTime(cursor.getTime() + 24 * 60 * 60 * 1000);
  }

  const series = Object.fromEntries(
    statuses.map((status) => [
      status,
      labels.map((label) => bucketMap.get(label)?.[status] ?? 0)
    ])
  );

  return { labels, series };
};

const buildDashboardFilters = (scope, extra = {}) => ({
  institute_id: scope.instituteId,
  institute_ids: scope.instituteIds,
  institute_name: scope.instituteName,
  institute_names: scope.instituteNames,
  terminal_id: scope.terminalId,
  period: scope.period,
  from: formatIstDateTime(scope.from),
  to: formatIstDateTime(scope.to),
  ...extra
});

const buildPeakActivityFromBucketRows = (scope, rows) => {
  if (scope.granularity === "hour") {
    const values = BUSINESS_HOURS.map(() => 0);
    rows.forEach((row) => {
      const index = BUSINESS_HOURS.indexOf(Number(row.bucket));
      if (index !== -1) {
        values[index] += toNumber(row.count);
      }
    });
    return {
      filters: buildDashboardFilters(scope),
      labels: BUSINESS_HOURS.map((hour) => formatHourLabel(hour)),
      values
    };
  }

  const bucketTotals = new Map();
  rows.forEach((row) => {
    const key = formatDayLabel(row.bucket);
    if (!key) {
      return;
    }
    bucketTotals.set(key, (bucketTotals.get(key) ?? 0) + toNumber(row.count));
  });

  const labels = [];
  const values = [];
  const cursor = new Date(scope.from);
  const end = new Date(scope.to);
  while (cursor.getTime() <= end.getTime()) {
    const label = formatDayLabel(cursor);
    labels.push(label);
    values.push(bucketTotals.get(label) ?? 0);
    cursor.setTime(cursor.getTime() + 24 * 60 * 60 * 1000);
  }

  return {
    filters: buildDashboardFilters(scope),
    labels,
    values
  };
};

const buildTotalTransactionsFromBucketRows = (scope, rows) => {
  const { labels, series } = buildSeries({
    granularity: scope.granularity,
    rows,
    statuses: SUCCESS_STATUSES,
    from: scope.from,
    to: scope.to
  });

  return {
    filters: buildDashboardFilters(scope),
    labels,
    issue: series.issue,
    return: series.return,
    renew: series.renew
  };
};

const buildSummaryFromStatusRows = (scope, statusRows, overdue) => {
  const counts = Object.fromEntries(SUCCESS_STATUSES.map((status) => [status, 0]));
  statusRows.forEach((row) => {
    counts[row.status] = toNumber(row.count);
  });

  return {
    filters: buildDashboardFilters(scope),
    issued: counts.issue,
    returned: counts.return,
    renewed: counts.renew,
    overdue
  };
};

const mapRecentIssueItems = (scope, rows, patronProfiles, limit) => ({
  filters: buildDashboardFilters(scope, { limit }),
  items: rows.map((row) => {
    const patronId = String(row.cardid || "");
    const profileKey = `${Number(row.institute_id)}::${patronId}`;
    const profile = patronProfiles.get(profileKey) || {
      name: "",
      department: "",
      photo: null
    };

    return {
      id: row.id,
      institute_id: Number(row.institute_id),
      institute_name: scope.instituteNameById[Number(row.institute_id)] || "",
      patronid: patronId,
      cardid: patronId,
      name: profile.name,
      department: profile.department,
      photo: profile.photo,
      itemid: row.bookid,
      bookid: row.bookid,
      title: row.title,
      duedate: formatDashboardDueDate(row.duedate),
      terminal_id: row.terminal_id,
      createdat: formatIstDateTime(row.createdat)
    };
  })
});

const getCachedPatronProfile = (key) => {
  const entry = patronProfileCache.get(key);
  if (!entry) {
    return null;
  }
  if (entry.expiresAt <= Date.now()) {
    patronProfileCache.delete(key);
    return null;
  }
  return entry.profile;
};

const cachePatronProfile = (key, profile) => {
  patronProfileCache.set(key, {
    profile,
    expiresAt: Date.now() + PROFILE_CACHE_TTL_MS
  });
};

const withSoftTimeout = async (promise, timeoutMs) =>
  Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs))
  ]);

export class DashboardService {
  async getUserRole(auth) {
    return Role.findByPk(auth.role_id);
  }

  async getMappedInstituteIds(userId) {
    const mappings = await UsersInstituteMap.findAll({
      where: { users_id: userId },
      attributes: ["institute_id"],
      raw: true
    });

    return [...new Set(mappings.map((entry) => Number(entry.institute_id)).filter((value) => Number.isInteger(value) && value > 0))];
  }

  async getAllActiveInstituteIds() {
    const institutes = await Institute.findAll({
      where: { status: true },
      attributes: ["id"],
      raw: true
    });

    return institutes.map((entry) => Number(entry.id)).filter((value) => Number.isInteger(value) && value > 0);
  }

  async resolveInstituteId(rawInstituteId) {
    const text = String(rawInstituteId ?? "").trim();
    if (!text) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "institute_id is mandatory"
      });
    }

    const numericId = Number(text);
    if (!Number.isNaN(numericId) && Number.isInteger(numericId) && numericId > 0) {
      return numericId;
    }

    const institute = await Institute.findOne({
      where: { name: text, status: true },
      attributes: ["id"]
    });
    if (!institute) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "institute_id is invalid"
      });
    }
    return Number(institute.id);
  }

  async assertInstituteAccess(auth, instituteId, role = null) {
    const resolvedRole = role ?? await this.getUserRole(auth);
    if (resolvedRole?.issuperadmin || resolvedRole?.name === ROLE_NAMES.SUPERADMIN) {
      return;
    }

    const mapping = await UsersInstituteMap.findOne({
      where: { users_id: auth.userid, institute_id: instituteId },
      attributes: ["id"]
    });
    if (!mapping) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "Unauthorized institute access"
      });
    }
  }

  async resolveScope(query, auth) {
    const requestedInstituteIdRaw = query.institute_id ?? query.insid;
    const hasInstituteFilter = String(requestedInstituteIdRaw ?? "").trim() !== "";
    const requestedInstituteId = hasInstituteFilter
      ? await this.resolveInstituteId(requestedInstituteIdRaw)
      : null;

    const role = await this.getUserRole(auth);
    const isSuperAdmin = role?.issuperadmin || role?.name === ROLE_NAMES.SUPERADMIN;

    let instituteIds;
    if (requestedInstituteId) {
      await this.assertInstituteAccess(auth, requestedInstituteId, role);
      instituteIds = [requestedInstituteId];
    } else if (isSuperAdmin) {
      instituteIds = await this.getAllActiveInstituteIds();
    } else {
      instituteIds = await this.getMappedInstituteIds(auth.userid);
    }

    if (!instituteIds.length) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "No institute mapping available for user"
      });
    }

    const terminalId = query.terminal_id ?? query.terminalid ?? null;
    if (terminalId !== null && terminalId !== undefined && String(terminalId).trim() !== "") {
      const parsedTerminalId = Number(terminalId);
      if (!Number.isInteger(parsedTerminalId) || parsedTerminalId < 1) {
        throw new AppError({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
          message: "terminal_id is invalid"
        });
      }
    }

    const range = resolveDashboardDateRange(query);
    const institutes = await Institute.findAll({
      where: {
        id: {
          [Op.in]: instituteIds
        }
      },
      attributes: ["id", "name"],
      raw: true
    });
    if (!institutes.length) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "institute_id is invalid"
      });
    }

    const where = buildScopeWhere({
      instituteIds,
      terminalId,
      from: range.from,
      to: range.to
    });

    const instituteNameMap = new Map(institutes.map((entry) => [Number(entry.id), entry.name]));
    const instituteNames = instituteIds.map((id) => instituteNameMap.get(id)).filter(Boolean);
    const responseInstituteId = instituteIds.length === 1 ? instituteIds[0] : null;

    return {
      instituteId: responseInstituteId,
      instituteIds,
      instituteName: responseInstituteId ? instituteNameMap.get(responseInstituteId) : "All mapped institutes",
      instituteNames,
      instituteNameById: Object.fromEntries(instituteNameMap),
      terminalId: terminalId === null || terminalId === undefined || String(terminalId).trim() === ""
        ? null
        : Number(terminalId),
      ...range,
      where
    };
  }

  async fetchTransactionBucketRows(scope) {
    const bucketExpression =
      scope.granularity === "hour"
        ? fn("HOUR", col("createdat"))
        : fn("DATE", col("createdat"));

    return Transaction.findAll({
      attributes: [
        [bucketExpression, "bucket"],
        "status",
        [fn("COUNT", col("id")), "count"]
      ],
      where: {
        ...scope.where,
        status: SUCCESS_STATUS_WHERE
      },
      group: [bucketGroupLiteral(scope.granularity), "status"],
      raw: true
    });
  }

  async fetchStatusCounts(scope) {
    return Transaction.findAll({
      attributes: ["status", [fn("COUNT", col("id")), "count"]],
      where: {
        ...scope.where,
        status: SUCCESS_STATUS_WHERE
      },
      group: ["status"],
      raw: true
    });
  }

  async fetchOverdueCount(scope) {
    const overdueRows = await sequelize.query(
      `
        SELECT COUNT(*) AS count
        FROM transaction AS issue_tx
        WHERE issue_tx.institute_id IN (:instituteIds)
          AND issue_tx.status = 'issue'
          AND issue_tx.type = 'issue'
          AND issue_tx.duedate IS NOT NULL
          AND issue_tx.duedate < :asOf
          ${scope.terminalId ? "AND issue_tx.terminal_id = :terminalId" : ""}
          AND NOT EXISTS (
            SELECT 1
            FROM transaction AS return_tx
            WHERE return_tx.institute_id = issue_tx.institute_id
              AND return_tx.bookid = issue_tx.bookid
              AND return_tx.cardid = issue_tx.cardid
              AND return_tx.status = 'return'
              AND return_tx.type = 'return'
              AND return_tx.createdat > issue_tx.createdat
              AND return_tx.createdat <= :asOf
          )
      `,
      {
        replacements: {
          instituteIds: scope.instituteIds,
          terminalId: scope.terminalId,
          asOf: scope.to
        },
        type: QueryTypes.SELECT
      }
    );
    return toNumber(overdueRows[0]?.count);
  }

  async fetchRecentIssueRows(scope, limit) {
    return Transaction.findAll({
      where: {
        ...scope.where,
        status: "issue",
        type: "issue"
      },
      attributes: [
        "id",
        "cardid",
        "bookid",
        "title",
        "duedate",
        "institute_id",
        "terminal_id",
        "createdat"
      ],
      order: [["createdat", "DESC"]],
      limit,
      raw: true
    });
  }

  async resolvePatronProfiles(rows) {
    const profiles = new Map();
    const uniquePatrons = [
      ...new Set(
        rows
          .map((row) => `${Number(row.institute_id)}::${String(row.cardid || "").trim()}`)
          .filter((value) => {
            const [, cardId] = value.split("::");
            return Boolean(cardId);
          })
      )
    ];

    const pendingPatrons = [];
    uniquePatrons.forEach((key) => {
      const cached = getCachedPatronProfile(key);
      if (cached) {
        profiles.set(key, cached);
      } else {
        pendingPatrons.push(key);
      }
    });

    await Promise.all(
      pendingPatrons.map(async (key) => {
        const [instituteIdText, patronId] = key.split("::");
        const instituteId = Number(instituteIdText);
        try {
          const result = await withSoftTimeout(
            lmsService.execute({
              instituteId,
              operation: "lookupUser",
              payload: {
                insid: instituteId,
                uid: patronId,
                profileOnly: true
              }
            }),
            PROFILE_LOOKUP_TIMEOUT_MS
          );

          const profile = extractPatronProfile(result);
          if (profile) {
            profiles.set(key, profile);
            cachePatronProfile(key, profile);
          }
        } catch {
          // Leave patron profile empty when LMS lookup fails.
        }
      })
    );

    return profiles;
  }

  async getSummary(query, auth) {
    const scope = await this.resolveScope(query, auth);
    const [statusRows, overdue] = await Promise.all([
      this.fetchStatusCounts(scope),
      this.fetchOverdueCount(scope)
    ]);
    return buildSummaryFromStatusRows(scope, statusRows, overdue);
  }

  async getTotalTransactions(query, auth) {
    const scope = await this.resolveScope(query, auth);
    const rows = await this.fetchTransactionBucketRows(scope);
    return buildTotalTransactionsFromBucketRows(scope, rows);
  }

  async getPeakActivity(query, auth) {
    const scope = await this.resolveScope(query, auth);
    const rows = await this.fetchTransactionBucketRows(scope);
    return buildPeakActivityFromBucketRows(scope, rows);
  }

  async getRecentIssues(query, auth) {
    const scope = await this.resolveScope(query, auth);
    const limit = normalizeLimit(query.limit ?? query.pageSize ?? query.pagesize);
    const rows = await this.fetchRecentIssueRows(scope, limit);
    const patronProfiles = await this.resolvePatronProfiles(rows);
    return mapRecentIssueItems(scope, rows, patronProfiles, limit);
  }

  async getOverview(query, auth) {
    const scope = await this.resolveScope(query, auth);
    const limit = normalizeLimit(query.limit ?? query.pageSize ?? query.pagesize);

    const [statusRows, overdue, bucketRows, recentRows] = await Promise.all([
      this.fetchStatusCounts(scope),
      this.fetchOverdueCount(scope),
      this.fetchTransactionBucketRows(scope),
      this.fetchRecentIssueRows(scope, limit)
    ]);

    const patronProfiles = await this.resolvePatronProfiles(recentRows);

    return {
      summary: buildSummaryFromStatusRows(scope, statusRows, overdue),
      totalTransactions: buildTotalTransactionsFromBucketRows(scope, bucketRows),
      peakActivity: buildPeakActivityFromBucketRows(scope, bucketRows),
      recentIssues: mapRecentIssueItems(scope, recentRows, patronProfiles, limit)
    };
  }
}

export const dashboardService = new DashboardService();
