import { KohaTransactionApiClient } from "../../../integrations/koha/client/kohaTransactionApiClient.js";
import { assertKohaSuccess, toSuccessPayload } from "../../../integrations/koha/utils/kohaResponse.js";
import { validateNewArrivalsBody, validateTopUsersBody } from "../validators/homeValidator.js";

const TOP_USERS_PATH = "/api/topusers.php";
const NEW_ARRIVALS_PATH = "/api/newarrivals.php";

const kohaClient = new KohaTransactionApiClient();

export const getTopUsers = async (body) => {
  const payload = validateTopUsersBody(body);
  const response = await kohaClient.post(TOP_USERS_PATH, payload);
  const data = assertKohaSuccess(response, "Unable to fetch top users");
  return toSuccessPayload(data);
};

export const getNewArrivals = async (body) => {
  const payload = validateNewArrivalsBody(body);
  const response = await kohaClient.post(NEW_ARRIVALS_PATH, payload);
  const data = assertKohaSuccess(response, "Unable to fetch new arrivals");
  return toSuccessPayload(data);
};
