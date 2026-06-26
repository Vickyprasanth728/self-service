import {
  buildLookupUserFailure,
  LOOKUP_USER_INVALID_CARD_MESSAGE,
  parseLookupUserResponse
} from "../../integrations/ncip/parsers/ncipResponseParser.js";

const unknownUserXml = `<?xml version="1.0" encoding="UTF-8"?>
<NCIPMessage version="http://www.niso.org/2008/ncip">
  <LookupUserResponse>
    <Problem>
      <ProblemType>Unkown User</ProblemType>
      <ProblemDetail>User is not known</ProblemDetail>
    </Problem>
  </LookupUserResponse>
</NCIPMessage>`;

describe("NCIP lookup user parser", () => {
  test("returns SIP-style failure for unknown user instead of throwing", () => {
    const result = parseLookupUserResponse(unknownUserXml);

    expect(result).toEqual(buildLookupUserFailure());
    expect(result.message).toBe(LOOKUP_USER_INVALID_CARD_MESSAGE);
    expect(result.status).toBe(false);
    expect(result.patronid).toBe("");
    expect(result.loaneditems).toEqual([]);
    expect(result.errors).toBeUndefined();
  });
});
