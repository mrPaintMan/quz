import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RevealedAnswerDisplay, ShownQuestionDisplay, showsBesidePicture } from "./QuestionDisplay";

const options = [{ text: "Sverige", imageId: null }];

describe("ShownQuestionDisplay and RevealedAnswerDisplay", () => {
  it("draw the question and its answer with the type's own display", () => {
    render(
      <>
        <ShownQuestionDisplay shown={{ type: "multipleChoice", options }} imageUrls={{}} />
        <RevealedAnswerDisplay revealed={{ type: "multipleChoice", options, correctIndex: 0 }} imageUrls={{}} />
      </>,
    );
    expect(screen.getAllByText("Sverige")).toHaveLength(2);
  });
});

describe("showsBesidePicture", () => {
  it("is a question showing options, a list or several fields, not one showing nothing (D80)", () => {
    expect(showsBesidePicture({ type: "multipleChoice", options: [] })).toBe(true);
    expect(showsBesidePicture({ type: "sort", items: [], firstLabel: "", lastLabel: "" })).toBe(true);
    expect(showsBesidePicture({ type: "match", left: [], right: [] })).toBe(true);
    expect(showsBesidePicture({ type: "freeText", labels: ["a) Artist", "b) År"] })).toBe(true);
    expect(showsBesidePicture({ type: "freeText", labels: [""] })).toBe(false);
    expect(showsBesidePicture({ type: "number" })).toBe(false);
  });
});
