import { parseLookupItemResponse } from "../../integrations/ncip/parsers/ncipResponseParser.js";

const unknownItemXml = `<?xml version="1.0" encoding="UTF-8"?>
<NCIPMessage xmlns="http://www.niso.org/2008/ncip" version="http://www.niso.org/schemas/ncip/v2_02/ncip_v2_02.xsd">
  <LookupItemResponse>
    <Problem>
      <ProblemType>Unknown Item</ProblemType>
      <ProblemDetail>Item is not known.</ProblemDetail>
    </Problem>
  </LookupItemResponse>
</NCIPMessage>`;

const foundItemXml = `<?xml version="1.0" encoding="UTF-8"?>
<NCIPMessage xmlns="http://www.niso.org/2008/ncip" version="http://www.niso.org/schemas/ncip/v2_02/ncip_v2_02.xsd">
  <LookupItemResponse>
    <ItemId>
      <ItemIdentifierValue>RF00001</ItemIdentifierValue>
    </ItemId>
    <ItemOptionalFields>
      <BibliographicDescription>
        <Title>SCIENCE</Title>
      </BibliographicDescription>
    </ItemOptionalFields>
  </LookupItemResponse>
</NCIPMessage>`;

describe("parseLookupItemResponse", () => {
  it("returns found=false for unknown item problems instead of throwing", () => {
    const parsed = parseLookupItemResponse(unknownItemXml, "RF00001111");
    expect(parsed.found).toBe(false);
    expect(parsed.unknownItem).toBe(true);
    expect(parsed.problems[0].detail).toBe("Item is not known.");
  });

  it("returns title when item exists", () => {
    const parsed = parseLookupItemResponse(foundItemXml, "RF00001");
    expect(parsed.found).toBe(true);
    expect(parsed.title).toBe("SCIENCE");
    expect(parsed.itemid).toBe("RF00001");
  });
});
