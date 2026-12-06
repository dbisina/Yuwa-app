import assert from "node:assert/strict";
import { test } from "node:test";
import { parseManageLink, upsertRecovered } from "../src/lib/recover-booking.ts";

const origin = "https://yuwahairworld.com.au";
const token = "abcdefghijklmnopqrstuvwxyzABC123";
const link = `${origin}/manage/YW-A1B2C3?t=${token}`;

test("accepts the original emailed manage link with whitespace and optional flags", () => {
  assert.deepEqual(parseManageLink(` ${link}&paid=1 \n`, [origin]), { ref: "YW-A1B2C3", token });
});

test("rejects lookalike URLs, malformed references and ambiguous or missing tokens", () => {
  for (const input of [link.replace(".com.au", ".com.au.example.com"), link.replace("https:", "http:"),
    link.replace("https://", "https://person@"), link.replace("/manage/", "/other/"), link.replace("A1B2C3", "123"),
    link.split("?")[0], `${link}&t=${token}`, link.replace(token, "too-short")]) {
    assert.equal(parseManageLink(input, [origin]), null, input);
  }
});

test("recovering a booking twice updates its details and keeps local reminders and prep progress", () => {
  const visit = { ref: "YW-A1B2C3", date: "2027-01-02", reminderId: null, reminderFor: null, prepDone: [] };
  const previous = { ...visit, date: "2027-01-01", reminderId: "reminder", reminderFor: "2027-01-01", prepDone: ["wash"] };
  const extra = { ...visit, ref: "YW-123456" };
  assert.deepEqual(upsertRecovered([extra], visit), [extra, visit]);
  assert.deepEqual(upsertRecovered([previous, extra], visit), [{ ...previous, date: visit.date }, extra]);
});
