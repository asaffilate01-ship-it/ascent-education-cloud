import { render, screen, fireEvent } from "@testing-library/react";
import { it, expect } from "vitest";
import QuantminsterLaunch from "./QuantminsterLaunch";
it("keeps fictional market practice local and supports retries and reset", () => {
  render(<QuantminsterLaunch />);
  fireEvent.click(
    screen.getByText("Practise prices, costs and interpretation"),
  );
  const choose = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  choose("+6%");
  expect(screen.queryByText("Next exercise")).toBeNull();
  choose("+3%");
  choose("Next exercise");
  choose("2 points");
  choose("Next exercise");
  choose("This exercise gained after costs.");
  choose("Finish practice");
  choose("Start again");
  expect(screen.getByText("+3%")).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByRole("link", { name: /Open Academy/ })).toHaveAttribute(
    "referrerpolicy",
    "no-referrer",
  );
});
