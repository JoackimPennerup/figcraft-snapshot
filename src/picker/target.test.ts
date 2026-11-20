// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "@effect/vitest";

import { describeElement, isPickable, stepFrom } from "@/src/picker/target";

const find = (selector: string): Element => {
  const el = document.querySelector(selector);
  if (!el) {
    throw new Error(`no ${selector} in the fixture`);
  }
  return el;
};

describe("picker targets", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <main id="main">
        <div id="first" class="card wide"><span id="inner"></span></div>
        <div id="second"></div>
      </main>`;
  });

  describe(isPickable, () => {
    it("rejects the page roots", () => {
      // GIVEN the html and body elements
      const roots = [document.documentElement, document.body];

      // WHEN asking whether they can be picked
      const pickable = roots.map(isPickable);

      // THEN neither can
      expect(pickable).toStrictEqual([false, false]);
    });

    it("accepts an element on the page", () => {
      // GIVEN an element inside the body
      const main = find("#main");

      // WHEN asking whether it can be picked
      const pickable = isPickable(main);

      // THEN it can
      expect(pickable).toBeTruthy();
    });
  });

  describe(stepFrom, () => {
    it("walks parents, children and siblings", () => {
      // GIVEN an element with a parent, a child and a next sibling
      const first = find("#first");

      // WHEN stepping in each direction
      const steps = {
        parent: stepFrom(first, "parent"),
        child: stepFrom(first, "child"),
        next: stepFrom(first, "next"),
        previous: stepFrom(find("#second"), "previous"),
      };

      // THEN each step lands on that neighbour
      expect(steps).toStrictEqual({
        parent: find("#main"),
        child: find("#inner"),
        next: find("#second"),
        previous: first,
      });
    });

    it("stops at the edges and below the page roots", () => {
      // GIVEN elements with no child, no next sibling, or only the body above them
      const [main, inner, second] = [
        find("#main"),
        find("#inner"),
        find("#second"),
      ];

      // WHEN stepping past those edges
      const steps = [
        stepFrom(main, "parent"),
        stepFrom(inner, "child"),
        stepFrom(second, "next"),
      ];

      // THEN there is nothing to step to
      expect(steps).toStrictEqual([undefined, undefined, undefined]);
    });
  });

  describe(describeElement, () => {
    it("names the element by its id and rounds its size", () => {
      // GIVEN an element with an id and a fractional size
      const first = find("#first");

      // WHEN describing it
      const label = describeElement(first, { width: 320.4, height: 179.6 });

      // THEN the label has its tag, id and rounded size
      expect(label).toBe("div#first · 320 × 180");
    });

    it("falls back to the first class when there is no id", () => {
      // GIVEN an element with classes but no id
      const card = find("#first");
      card.removeAttribute("id");

      // WHEN describing it
      const label = describeElement(card, { width: 1, height: 2 });

      // THEN the label uses its first class
      expect(label).toBe("div.card · 1 × 2");
    });
  });
});
