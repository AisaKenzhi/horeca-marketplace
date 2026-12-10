// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { Field } from "@/components/primitives";

afterEach(() => {
  cleanup();
});

describe("Field", () => {
  it("links hint and error text to the control it wraps", () => {
    render(
      <Field htmlFor="qty" label="Количество" hint="Шаг 2" error="Минимум 2">
        <input id="qty" />
      </Field>,
    );

    const input = screen.getByLabelText("Количество");
    const describedBy = input.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(input).toHaveAttribute("aria-invalid", "true");
    const ids = (describedBy ?? "").split(" ").filter(Boolean);
    expect(ids).toHaveLength(2);
    expect(document.getElementById(ids[0] ?? "")).toHaveTextContent("Шаг 2");
    expect(document.getElementById(ids[1] ?? "")).toHaveTextContent("Минимум 2");
  });

  it("keeps the control unchanged when there is nothing to describe", () => {
    render(
      <Field htmlFor="qty" label="Количество">
        <input id="qty" />
      </Field>,
    );
    const input = screen.getByLabelText("Количество");
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(input).not.toHaveAttribute("aria-invalid");
  });
});
