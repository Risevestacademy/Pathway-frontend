import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { focusPageStart } from "./useRouteFocus";
import { useFocusFallback } from "./useFocusFallback";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("focusPageStart", () => {
  it("focuses the page's heading, without adding it to the Tab order", () => {
    document.body.innerHTML = `<main><h1>Opportunities</h1><button>Apply</button></main>`;

    focusPageStart();

    const heading = document.querySelector("h1");
    expect(document.activeElement).toBe(heading);
    expect(heading?.getAttribute("tabindex")).toBe("-1");
  });

  it("focuses the page until a heading that loads later appears, then the heading", async () => {
    document.body.innerHTML = `<main><p>Loading</p></main>`;
    const main = document.querySelector("main") as HTMLElement;

    focusPageStart();
    expect(document.activeElement).toBe(main);

    main.innerHTML = `<h1>My Pathway</h1>`;
    await waitFor(() => expect(document.activeElement).toBe(main.querySelector("h1")));
  });

  it("leaves focus alone if the user has moved on before the heading appears", async () => {
    document.body.innerHTML = `<main><p>Loading</p><button>Retry</button></main>`;
    const main = document.querySelector("main") as HTMLElement;

    focusPageStart();
    (main.querySelector("button") as HTMLButtonElement).focus();
    main.insertAdjacentHTML("afterbegin", `<h1>My Pathway</h1>`);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(document.activeElement?.textContent).toBe("Retry");
  });
});

function Item({ onRemove }: { onRemove: () => void }) {
  const ref = useFocusFallback<HTMLButtonElement>((node) => node.closest("li"));
  return (
    <button ref={ref} type="button" onClick={onRemove}>
      Mark as read
    </button>
  );
}

function List() {
  const [unread, setUnread] = useState(true);
  return (
    <ul>
      <li>
        A new opportunity
        {unread && <Item onRemove={() => setUnread(false)} />}
      </li>
    </ul>
  );
}

describe("useFocusFallback", () => {
  it("moves focus to the fallback when the focused control removes itself", async () => {
    render(<List />);

    await userEvent.click(screen.getByRole("button", { name: "Mark as read" }));

    await waitFor(() => expect(document.activeElement?.tagName).toBe("LI"));
    expect(screen.queryByRole("button", { name: "Mark as read" })).toBeNull();
  });
});
