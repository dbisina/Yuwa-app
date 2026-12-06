import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Field, Notice } from "@/components/blocks";
import { Screen, goBack } from "@/components/screen";
import { Body, Button } from "@/components/ui";
import { joinWaitlist } from "@/lib/api";
import { useContent } from "@/lib/content";
import { useStore } from "@/lib/store";

export default function Waitlist() {
  const params = useLocalSearchParams<{ service?: string; from?: string }>();
  const serviceId = Number(params.service);
  const service = useContent().findVariant(serviceId);
  const { contact, ready } = useStore();
  const [name, setName] = useState(contact.name);
  const [email, setEmail] = useState(contact.email);
  const [fromDate, setFromDate] = useState(params.from ?? "");
  const [toDate, setToDate] = useState(params.from ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const lock = useRef(false);
  const initialised = useRef(false);
  useEffect(() => {
    if (!ready || initialised.current) return;
    initialised.current = true;
    setName((current) => current || contact.name);
    setEmail((current) => current || contact.email);
  }, [ready, contact.name, contact.email]);

  async function submit() {
    if (lock.current || !service) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await joinWaitlist({ serviceId, name, email, fromDate, toDate });
      setDone(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not join the waitlist.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen title="Join the waitlist" subtitle={service?.name} back={goBack} standalone>
      {done ? <>
        <Notice icon="info">You’re on the waitlist. We’ll email you if a suitable time opens.</Notice>
        <Button title="Back to booking" onPress={goBack} />
      </> : service ? <>
        <Body>Tell us which days work for you. If a time opens, you’ll receive an email with a link to book.</Body>
        <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" maxLength={100} />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={200} />
        <Field label="First day" value={fromDate} onChangeText={setFromDate} placeholder="YYYY-MM-DD" maxLength={10} />
        <Field label="Last day" value={toDate} onChangeText={setToDate} placeholder="YYYY-MM-DD" maxLength={10} />
        {error ? <Notice icon="info">{error}</Notice> : null}
        <Button title={busy ? "Joining…" : "Join waitlist"} onPress={submit} disabled={busy || !name.trim() || !email.trim() || !fromDate || !toDate} />
      </> : <Notice icon="info">Choose a service from Book first.</Notice>}
    </Screen>
  );
}
