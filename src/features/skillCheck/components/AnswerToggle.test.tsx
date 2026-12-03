import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnswerToggle } from "./AnswerToggle";

afterEach(cleanup);

describe("AnswerToggle", () => {
  it("labels the group with the skill name and starts with nothing selected", () => {
    render(
      <AnswerToggle skillId="html" skillName="HTML" value={undefined} onChange={() => {}} />,
    );
    expect(screen.getByRole("group", { name: "Your answer for HTML" })).toBeTruthy();
    const radios = screen.getAllByRole<HTMLInputElement>("radio");
    expect(radios).toHaveLength(3);
    expect(radios.every((radio) => !radio.checked)).toBe(true);
  });

  it("reports the chosen answer", async () => {
    const onChange = vi.fn();
    render(<AnswerToggle skillId="html" skillName="HTML" value={undefined} onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Not yet" }));
    expect(onChange).toHaveBeenCalledWith("DONT_HAVE");
  });

  it("shows the current value as checked", () => {
    render(<AnswerToggle skillId="html" skillName="HTML" value="HAVE" onChange={() => {}} />);
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Have" }).checked).toBe(true);
  });

  it("marks the chosen answer with a check and an outline, not just a tint", () => {
    const { container } = render(
      <AnswerToggle skillId="html" skillName="HTML" value="NOT_SURE" onChange={() => {}} />,
    );
    const checks = Array.from(container.querySelectorAll("svg"));
    const visible = checks.filter((check) => !check.classList.contains("invisible"));
    expect(checks).toHaveLength(3);
    expect(visible).toHaveLength(1);
    expect(visible[0].parentElement?.textContent).toBe("Not sure");
    expect(visible[0].parentElement?.className).toContain("ring-current");
  });
});
