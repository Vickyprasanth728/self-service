import { KohaTransactionApiClient } from "../../../integrations/koha/client/kohaTransactionApiClient.js";
import { assertKohaSuccess } from "../../../integrations/koha/utils/kohaResponse.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { parseAllocatedItems } from "../utils/parseAllocatedItems.js";
import { roundMoney } from "../utils/money.js";

const LOOKUP_PATH = "/api/lookupusers.php";
const UPDATE_FINE_PATH = "/api/update_kohafine.php";

const kohaClient = new KohaTransactionApiClient();

export const lookupPatronFines = async (patronid) => {
  const normalizedPatronId = String(patronid || "").trim();

  if (!normalizedPatronId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "patronid is required"
    });
  }

  const response = await kohaClient.post(LOOKUP_PATH, { patronid: normalizedPatronId });
  return assertKohaSuccess(response, "User not found");
};

export const buildKohaFineUpdatePayload = (allocatedItems, patronid) => {
  const items = parseAllocatedItems(allocatedItems);
  const normalizedPatronId = String(patronid || "").trim();

  return items.map((item) => ({
    patronid: String(item?.patronid || normalizedPatronId).trim(),
    itemid: String(item?.itemid || "").trim(),
    amount: roundMoney(item?.amount),
    manager_id: String(item?.manager_id || item?.patronid || normalizedPatronId).trim()
  }));
};

export const updateKohaFines = async (allocatedItems, patronid) => {
  const payload = buildKohaFineUpdatePayload(allocatedItems, patronid);

  if (!payload.length) {
    throw new AppError({
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: "No allocated items to update in Koha"
    });
  }

  const response = await kohaClient.post(UPDATE_FINE_PATH, payload);

  if (response?.issuccess === false) {
    throw new AppError({
      statusCode: 502,
      code: ERROR_CODES.KOHA_API_ERROR,
      message: response?.message || response?.errormessage || "Koha fine update failed"
    });
  }

  return payload;
};

export const getOverdueItems = (kohaData) => {
  const overdueItems = kohaData?.overdue_items;

  if (!Array.isArray(overdueItems)) {
    return [];
  }

  return overdueItems;
};

export const calculateTotalOutstanding = (overdueItems) =>
  overdueItems.reduce((sum, item) => sum + Number(item.fine || 0), 0);
