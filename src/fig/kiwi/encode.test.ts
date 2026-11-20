import { describe, expect, it } from "@effect/vitest";

import { encodeMessage } from "@/src/fig/kiwi/encode";
import { parseSchema } from "@/src/fig/kiwi/schema";

const schema = parseSchema(`
enum Kind A=0 B=5
struct Point float x, float y
message Thing Kind kind=1, Point[] points=3, string label=4
`);

describe(encodeMessage, () => {
  it("writes each present field after its id, then a zero", () => {
    // GIVEN a message with an enum by name and a list of structs
    const value = { kind: "B", points: [{ x: 0, y: 1 }] };

    // WHEN encoding it
    const bytes = [...encodeMessage(schema, "Thing", value)];

    // THEN: id 1, B = 5, id 3, one point (x = 0, y = 1.0), end
    expect(bytes).toStrictEqual([1, 5, 3, 1, 0, 0x7f, 0, 0, 0, 0]);
  });

  it("skips fields set to undefined", () => {
    // GIVEN a message whose only field is undefined
    const value = { label: undefined };

    // WHEN encoding it
    const bytes = [...encodeMessage(schema, "Thing", value)];

    // THEN only the end marker is written
    expect(bytes).toStrictEqual([0]);
  });

  it("rejects a struct missing a field", () => {
    // GIVEN a point without y
    const value = { points: [{ x: 1 }] };

    // WHEN encoding it
    const encode = () => encodeMessage(schema, "Thing", value);

    // THEN it names the missing field
    expect(encode).toThrow("encode: Point needs field y");
  });

  it("rejects a field the message doesn't have", () => {
    // GIVEN a message with an unknown field
    const value = { colour: "red" };

    // WHEN encoding it
    const encode = () => encodeMessage(schema, "Thing", value);

    // THEN it names the field
    expect(encode).toThrow("encode: Thing has no field colour");
  });

  it("rejects an enum value the enum doesn't have", () => {
    // GIVEN a kind the enum doesn't define
    const value = { kind: "C" };

    // WHEN encoding it
    const encode = () => encodeMessage(schema, "Thing", value);

    // THEN it names the value and the enum
    expect(encode).toThrow('encode: "C" is not a value of Kind');
  });
});
