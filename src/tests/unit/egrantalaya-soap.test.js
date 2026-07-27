import { EGRANTALAYA_SOAP_ACTIONS } from "../../integrations/egrantalaya/soapActions.js";
import {
  buildCheckInItemSoap,
  buildLookupItemSoap,
  buildLookupUserSoap,
  escapeXml
} from "../../integrations/egrantalaya/builders/soapBuilders.js";
import {
  parseCheckOutResponse,
  parseLookupItemResponse,
  parseLookupUserResponse
} from "../../integrations/egrantalaya/parsers/soapParsers.js";
import { EgrantalayaHandler } from "../../integrations/egrantalaya/egrantalayaHandler.js";

describe("EGRANTALAYA SOAP builders", () => {
  test("Lookupitem element uses lowercase i", () => {
    const xml = buildLookupItemSoap({
      username: "u",
      password: "p",
      cluster: "C1",
      agencyCode: "A1",
      itemCode: "BK001"
    });
    expect(xml).toContain("<Lookupitem xmlns=\"http://tempuri.org/\">");
    expect(xml).not.toContain("<LookupItem xmlns=");
    expect(EGRANTALAYA_SOAP_ACTIONS.LookupItem).toBe("http://tempuri.org/Lookupitem");
  });

  test("CheckInItem repeats username/password in body", () => {
    const xml = buildCheckInItemSoap({
      username: "user1",
      password: "pass1",
      cluster: "C1",
      agencyCode: "A1",
      itemCode: "BK001"
    });
    expect(xml).toMatch(/<soap:Body>[\s\S]*<userName>user1<\/userName>/);
    expect(xml).toMatch(/<soap:Body>[\s\S]*<password>pass1<\/password>/);
  });

  test("escapes XML special characters", () => {
    expect(escapeXml(`a&b<c>"d'e`)).toBe("a&amp;b&lt;c&gt;&quot;d&apos;e");
  });

  test("trims password in handler config", () => {
    const handler = new EgrantalayaHandler({
      host: "http://example.com/service.asmx",
      username: "u",
      password: "  secret  ",
      cluster: "C",
      agency_code: "A"
    });
    expect(handler.config.password).toBe("secret");
  });
});

describe("EGRANTALAYA SOAP parsers", () => {
  test("parses successful LookupUser and clears overdue", () => {
    const xml = `<?xml version="1.0"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <LookupUserResponse xmlns="http://tempuri.org/">
      <LookupUserResult>
        <IsSuccess>true</IsSuccess>
        <memberCode>K00001</memberCode>
        <membername>Ada Lovelace</membername>
        <amount_due>0</amount_due>
        <LoanedItems>
          <LoanedItem>
            <accession>BK001</accession>
            <title>Book A</title>
            <due_date>2026-08-01</due_date>
          </LoanedItem>
        </LoanedItems>
      </LookupUserResult>
    </LookupUserResponse>
  </soap:Body>
</soap:Envelope>`;

    const result = parseLookupUserResponse(xml);
    expect(result.status).toBe(true);
    expect(result.patronid).toBe("K00001");
    expect(result.name).toBe("Ada Lovelace");
    expect(result.loaneditems).toEqual([
      { itemid: "BK001", title: "Book A", duedate: "2026-08-01", fine: "0" }
    ]);
    expect(result.overdueitemscount).toBe("0");
    expect(result.overdueitems).toEqual([]);
  });

  test("LookupUser failure for invalid patron", () => {
    const xml = `<?xml version="1.0"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <LookupUserResponse xmlns="http://tempuri.org/">
      <LookupUserResult>
        <IsSuccess>false</IsSuccess>
        <Message>Not a Valid Patron</Message>
      </LookupUserResult>
    </LookupUserResponse>
  </soap:Body>
</soap:Envelope>`;

    const result = parseLookupUserResponse(xml);
    expect(result.status).toBe(false);
    expect(result.message).toContain("Not a Valid Patron");
  });

  test("LookupItem success and failure", () => {
    const ok = parseLookupItemResponse(
      `<?xml version="1.0"?>
      <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
        <soap:Body>
          <LookupitemResponse xmlns="http://tempuri.org/">
            <LookupitemResult>
              <itemCode>BK001</itemCode>
              <title>Book A</title>
            </LookupitemResult>
          </LookupitemResponse>
        </soap:Body>
      </soap:Envelope>`,
      "BK001"
    );
    expect(ok.status).toBe(true);
    expect(ok.title).toBe("Book A");

    const fail = parseLookupItemResponse(
      `<?xml version="1.0"?>
      <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
        <soap:Body>
          <LookupitemResponse xmlns="http://tempuri.org/">
            <LookupitemResult>
              <Message>Item not found</Message>
            </LookupitemResult>
          </LookupitemResponse>
        </soap:Body>
      </soap:Envelope>`,
      "MISSING"
    );
    expect(fail.status).toBe(false);
    expect(fail.title).toBe("Item not found");
  });

  test("Checkout ProblemType becomes FAIL", () => {
    const parsed = parseCheckOutResponse(
      `<?xml version="1.0"?>
      <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
        <soap:Body>
          <CheckOutItemResponse xmlns="http://tempuri.org/">
            <CheckOutItemResult>
              <ProblemType>Item already issued</ProblemType>
            </CheckOutItemResult>
          </CheckOutItemResponse>
        </soap:Body>
      </soap:Envelope>`,
      "BK002",
      "K00001"
    );
    expect(parsed.ok).toBe(false);
    expect(parsed.screenMessage).toBe("Item already issued");
  });
});

describe("EGRANTALAYA LookupUser SOAP envelope", () => {
  test("includes Cluster agencyCode memberCode", () => {
    const xml = buildLookupUserSoap({
      username: "u",
      password: "p",
      cluster: "CL",
      agencyCode: "AG",
      memberCode: "K1"
    });
    expect(xml).toContain("<Cluster>CL</Cluster>");
    expect(xml).toContain("<agencyCode>AG</agencyCode>");
    expect(xml).toContain("<memberCode>K1</memberCode>");
  });
});
