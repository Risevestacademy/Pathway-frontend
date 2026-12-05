import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { HistoryTab } from "./HistoryTab";

afterEach(cleanup);

describe("screens with no backend yet", () => {
  it("says History isn’t connected", () => {
    render(<HistoryTab />);

    expect(screen.getByText("Not connected yet")).toBeTruthy();
  });
});
