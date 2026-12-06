import { router } from "expo-router";
import { useRef, useState } from "react";
import { Field, Notice } from "@/components/blocks";
import { Screen, goBack } from "@/components/screen";
import { Body, Button } from "@/components/ui";
import { API, ApiError, getBooking } from "@/lib/api";
import { useContent } from "@/lib/content";
import { parseManageLink } from "@/lib/recover-booking";
import { useStore } from "@/lib/store";

export default function FindBooking() {
  const { ready, recoverVisit } = useStore();
  const { site } = useContent();
  const lock = useRef(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function find() {
    if (lock.current || !ready) return;
    const key = parseManageLink(value, [API, site.url]);
    if (!key) return setError("Paste the private manage link from your Yuwa booking email.");
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const { booking } = await getBooking(key.ref, key.token);
      if (booking.ref !== key.ref || !Number.isSafeInteger(booking.serviceId))
        throw new Error("Couldn't verify this booking. Check the link and try again.");
      recoverVisit({ ...booking, serviceId: booking.serviceId!, token: key.token, reminderId: null, reminderFor: null, prepDone: [] });
      router.replace({ pathname: "/visit/[ref]", params: { ref: key.ref } });
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 404 ? "This booking link did not match. Check your confirmation email." :
        cause instanceof Error ? cause.message : "Couldn't find this booking.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen title="Find my booking" back={goBack} standalone>
      <Body>Copy the private manage link from your Yuwa confirmation email and paste it here.</Body>
      <Field label="Booking link" value={value} onChangeText={setValue} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={2048} />
      {error ? <Notice icon="info">{error}</Notice> : null}
      <Button title={busy ? "Finding booking…" : "Find booking"} disabled={!ready || busy || !value.trim()} onPress={find} />
    </Screen>
  );
}
