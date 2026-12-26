import { test, expect } from "@playwright/test";
import {
  academicRecords,
  tenant,
  user,
} from "./support/syntheticAcademicRecords";
import { dismissConsent } from "./support/layoutEvidence";

for (const [width, role] of [
  [360, "lecturer"],
  [768, "centre_director"],
  [1440, "centre_director"],
] as const) {
  test("Weekly timetable review at " + width, async ({ context, page }) => {
    test.setTimeout(60000);
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(45000);
    await context.route("**/*", (r) =>
      new URL(r.request().url()).hostname === "127.0.0.1"
        ? r.continue()
        : r.abort(),
    );
    await page.setViewportSize({ width, height: 900 });
    const id = (n: number) => "00000000-0000-4000-8000-00000000000" + n;
    const lecture = id(3),
      run = id(4),
      choice = id(5),
      tutor = role === "lecturer";
    const before = "2026-10-01T00:00:00+00:00",
      after = "2026-10-03T00:00:00+00:00";
    const saved = {
      tenant_id: tenant,
      id: lecture,
      lecturer_id: user.id,
      module_id: id(2),
      is_active: true,
      updated_at: before,
      room: "Lab1",
      start_time: "09:00:00",
      end_time: "09:45:00",
      effective_from: "2030-01-01",
      effective_until: "2030-02-01",
      recurrence: "weekly",
      day_of_week: 1,
      modules: { title: "English", programmes: { title: "Example" } },
    };
    const fixture = await academicRecords(context, role, {
      scheduled_lectures: tutor ? [] : [saved],
    });
    const cancelling = width === 768;
    const proposed = {
      id: choice,
      weekday: cancelling ? 1 : 2,
      start: cancelling ? "09:00" : "10:00",
      room: cancelling ? "Lab1" : "Lab2",
      operation: tutor ? "create" : cancelling ? "cancel" : "move",
      from: saved.effective_from,
    };
    const item = {
      id: id(6),
      version: before,
      proposed,
      created: before,
      state: "pending",
      eligible: true,
    };
    let calls = 0,
      reads = 0;
    fixture.overrides.set("academic-desk", ({ body }) => {
      if (body?.path === "")
        return {
          body: {
            role: tutor ? "tutor" : "director",
            runs: [{ id: run, scheduleLecture: lecture }],
          },
        };
      const command = body?.payload as
        { action: string; id: string } | undefined;
      if (command) {
        calls++;
        if (tutor) expect(command).toMatchObject({ expected: proposed });
      } else reads++;
      const approved = command?.action === "approve";
      if (approved)
        Object.assign(saved, {
          updated_at: after,
          start_time: proposed.start + ":00",
          end_time: "11:45:00",
          room: proposed.room,
          day_of_week: proposed.weekday,
        });
      const state = approved ? "approved" : "pending";
      return {
        body: {
          run,
          tenant,
          lecture,
          version: saved.updated_at,
          current: {
            weekday: saved.day_of_week,
            start: saved.start_time.slice(0, 5),
            room: saved.room,
            active: !tutor && !(approved && cancelling),
            draft: tutor,
            module: "English",
            from: saved.effective_from,
            until: saved.effective_until,
            minutes: 90,
          },
          choices: [proposed],
          history:
            tutor && !command
              ? []
              : [
                  {
                    ...item,
                    id: command?.id || item.id,
                    state,
                    applied_version: approved ? after : null,
                  },
                ],
          receipt: command ? { id: command.id, state } : null,
        },
      };
    });
    await page.goto(tutor ? "/schedule" : "/director/schedule");
    await dismissConsent(page);
    const region = page.getByRole("region", {
      name: "Omniqora timetable review",
    });
    await region.getByText("Check linked classes").click();
    await region
      .getByRole("button", { name: tutor ? /Review linked class/ : /English/ })
      .click();
    await expect(region.getByText(/Checks for changes/)).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect.poll(() => reads).toBe(2);
    if (tutor) {
      await region.getByLabel("Available weekly options").selectOption(choice);
      await region.getByText("Review proposal").click();
    } else {
      await region
        .getByLabel(/Reason for decision/)
        .fill("Room and staff verified");
      await region
        .getByRole("button", { name: "Approve", exact: true })
        .click();
    }
    if (cancelling)
      await expect(
        region.getByText(/Approval removes all remaining/),
      ).toBeVisible();
    if (tutor)
      await expect(region.getByText(/Send proposal for English/)).toContainText(
        "Create weekly class",
      );
    expect(calls).toBe(0);
    await region
      .getByRole("button", { name: tutor ? "Send proposal" : "Approve change" })
      .click();
    await expect(
      region.getByText(tutor ? "Change pending." : "Change approved."),
    ).toBeVisible();
    expect(calls).toBe(1);
    await expect
      .poll(() => region.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      .toBe(true);
  });
}
