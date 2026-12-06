// Three clear steps: style, time, details and fee. The floating button is always the next thing to do.
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, View, type ScrollViewInstance } from "react-native";
import { Check, Field, Group, Row, Steps, Tag, card } from "@/components/blocks";
import { Chips, categories, type Category } from "@/components/browse";
import { Icon } from "@/components/icon";
import { LegalLinks } from "@/components/legal-links";
import { Enter, useLoop } from "@/components/motion";
import { Screen } from "@/components/screen";
import { SlotPicker } from "@/components/slot-picker";
import { Body, Button, Display, Photo, Press } from "@/components/ui";
import { serviceImage } from "@/content/images";
import { canPayFull, type Service } from "@/content/model";
import { useContent } from "@/lib/content";
import { fmtPrice, startingPrice } from "@/content/services";
import { ApiError, createBooking, getAvailability, type Availability } from "@/lib/api";
import { addMinutes, hourRange, prettyDate, shortDuration, t12 } from "@/lib/format";
import { useStore, type Visit } from "@/lib/store";
import { useAndroidBack } from "@/lib/use-android-back";
import { useVisitSync } from "@/lib/use-visit-sync";
import { c, radius, shadow } from "@/theme";

const STEPS = ["Style", "Time", "Confirm"];
const CONSULT = 59433565;

function CollectionRow({ col, onPress }: { col: Service; onPress: () => void }) {
  return (
    <Press onPress={onPress} sink={0.98} accessibilityLabel={`${col.title}, ${col.variants.length} options, from ${fmtPrice(startingPrice(col))}`}
      style={[card, { flexDirection: "row", alignItems: "center", gap: 12, padding: 8, paddingRight: 12 }]}>
      <Photo src={col.image.src} alt="" width={300} style={{ width: 92, height: 100, borderRadius: 18 }} />
      <View style={{ flex: 1, gap: 4 }}>
        <Body size={15} weight="bold" style={{ lineHeight: 19 }}>{col.title}</Body>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Body size={12} color={c.muted}>{col.variants.length} options</Body>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Icon name="clock" size={13} color={c.muted} />
            <Body size={12} color={c.muted}>{hourRange(col.variants)}</Body>
          </View>
        </View>
        <Body size={13} color={c.muted}>From <Body size={17} weight="heavy" color={c.rose}>{fmtPrice(startingPrice(col))}</Body></Body>
      </View>
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c.blush, alignItems: "center", justifyContent: "center" }}>
        <Icon name="next" color={c.rose} size={18} />
      </View>
    </Press>
  );
}

/** Calendar-shaped placeholder while open times load. */
function Loading() {
  const v = useLoop(1200);
  const opacity = v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.45, 1, 0.45] });
  return (
    <Animated.View accessible accessibilityLabel="Loading available times" style={{ opacity, gap: 16 }}>
      <View style={[card, { height: 340, padding: 18, gap: 14 }]}>
        <View style={{ height: 20, width: 150, borderRadius: 10, backgroundColor: c.blush }} />
        {[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ height: 38, borderRadius: 19, backgroundColor: c.blush }} />)}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>{[0, 1, 2].map((i) => <View key={i} style={{ flex: 1, height: 48, borderRadius: 16, backgroundColor: c.blush }} />)}</View>
    </Animated.View>
  );
}

export default function Book() {
  const params = useLocalSearchParams<{ service?: string; collection?: string }>();
  const navigation = useNavigation();
  const { contact, addVisit } = useStore();
  const { refresh } = useVisitSync();
  const scroll = useRef<ScrollViewInstance>(null);

  const [category, setCategory] = useState<Category>("All");
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [avail, setAvail] = useState<Availability | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [form, setForm] = useState({ ...contact, extensionColour: "", notes: "" });
  const [agreed, setAgreed] = useState(false);
  const [payFull, setPayFull] = useState(false);
  const { collections, settings, book: page, findVariant, bySlug, feeFor } = useContent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0); // bumps on every restart, so choosing the same service again reloads it
  const latest = useRef(0);

  const v = serviceId ? findVariant(serviceId) : null;
  const fee = v ? feeFor(v.price) : 0;
  const offerFull = !!v && canPayFull(v.price, settings);
  const full = offerFull && payFull;
  const charge = full ? v!.price! : fee;
  const step = !serviceId ? 1 : !details ? 2 : 3;
  const group = step === 1 && open ? bySlug(open) : undefined;

  const reset = useCallback(() => {
    setServiceId(null); setDetails(false); setAgreed(false); setPayFull(false); setError(""); setAttempt((n) => n + 1);
    setForm((f) => ({ ...f, extensionColour: "", notes: "" }));
  }, []);

  // Arriving from a card or a look preselects the service or opens its group. Params are then cleared so a repeat tap works.
  useEffect(() => {
    if (!params.service && !params.collection) return;
    reset();
    const id = Number(params.service);
    if (findVariant(id)) setServiceId(id);
    setOpen(params.collection ?? null);
    router.setParams({ service: undefined, collection: undefined });
  }, [params.service, params.collection, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the form filled with whatever the profile holds.
  useEffect(() => { setForm((f) => ({ ...f, ...contact })); }, [contact]);

  const load = useCallback(async (id: number) => {
    setError("");
    const mine = ++latest.current; // only the newest request may answer
    try {
      const a = await getAvailability(id);
      if (mine !== latest.current) return;
      setAvail(a);
      setDate((d) => (d && a.days[d] ? d : Object.keys(a.days).sort()[0] ?? null));
    } catch (e) { if (mine === latest.current) setError((e as ApiError).message); }
  }, []);
  useEffect(() => { latest.current++; setAvail(null); setDate(null); setTime(null); setDetails(false); setPayFull(false); if (serviceId) load(serviceId); }, [serviceId, attempt, load]);
  useAndroidBack(step > 1 || !!open, () => (step === 3 ? setDetails(false) : step === 2 ? reset() : setOpen(null)));
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [step, open]);
  // Once a style is chosen the booking takes the whole screen.
  useEffect(() => { navigation.setOptions({ tabBarStyle: step > 1 ? { display: "none" } : undefined }); }, [navigation, step]);

  async function confirm() {
    if (!v || !date || !time || busy) return;
    if (form.name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(form.email.trim()) || form.phone.replace(/\D/g, "").length < 8)
      return setError("Please enter your name, a valid email and a phone number.");
    setBusy(true); setError("");
    try {
      const r = await createBooking({ serviceId: v.id, date, time, agreed, payFull: full, ...form, email: form.email.trim() });
      const fresh: Visit = {
        ref: r.ref, token: r.token, serviceId: v.id, date, time, status: r.status, fee: r.fee,
        payment: r.charge ? "due" : "none", checkoutUrl: r.checkoutUrl,
        charge: r.charge, refunded: 0, serviceName: `${v.collection.title}: ${v.name}`, price: v.price, mins: v.mins, changeHours: settings.freeChangeHours,
        canCancel: true, refundIfCancel: false, canReschedule: false, reminderId: null, reminderFor: null, prepDone: [],
      };
      addVisit(fresh, { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() });
      reset();
      router.push({ pathname: "/visit/[ref]", params: { ref: r.ref } });
      if (r.checkoutUrl) await WebBrowser.openBrowserAsync(r.checkoutUrl).catch(() => {});
      await refresh(fresh).catch(() => {}); // the booking screen checks again too
    } catch (e) {
      const err = e as ApiError;
      setError(err.message);
      if (err.status === 409) { setDetails(false); setTime(null); load(v.id); }
    } finally { setBusy(false); }
  }

  const pick = category === "All" || category === "Saved" ? null : categories[category];
  const list = collections.filter((col) => !pick || pick.services.includes(col.slug));

  const problem = !!error && <Body size={14} weight="semi" color={c.rose} selectable accessibilityRole="alert">{error}</Body>;
  const footer = step === 2 && v && date && time ? (
    <View style={{ borderRadius: 28, backgroundColor: c.ink, padding: 12, paddingLeft: 20, flexDirection: "row", alignItems: "center", gap: 12, boxShadow: shadow.nav }}>
      <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
        <Body size={15} weight="bold" color={c.porcelain}>{prettyDate(date)}</Body>
        <Body size={12} color={c.pink}>{t12(time)} – {t12(addMinutes(time, v.mins))}</Body>
      </View>
      <Button title="Continue" arrow height={52} onPress={() => { setError(""); setDetails(true); }} style={{ gap: 10, paddingLeft: 20 }} />
    </View>
  ) : step === 3 ? (
    <View style={{ borderRadius: 28, backgroundColor: c.white, padding: 12, gap: 8, boxShadow: shadow.float }}>
      {problem}
      {!agreed && <Body size={12} color={c.muted} style={{ textAlign: "center" }}>Tick the agreement above to continue.</Body>}
      <Button title={busy ? "Working…" : charge ? `Pay $${charge} & confirm` : "Confirm booking"} arrow disabled={busy || !agreed} onPress={confirm} />
    </View>
  ) : undefined;

  return (
    <Screen scrollRef={scroll} footer={footer || undefined} footerSpace={step === 3 ? 130 : 96} standalone={step > 1} gap={18}
      eyebrow={step === 1 && !group ? "New booking" : undefined}
      title={group ? group.title : step === 1 ? "Choose a style" : step === 2 ? "Pick a date & time" : "Confirm"}
      subtitle={group ? "Tap an option to pick a time" : undefined}
      back={step === 3 ? () => setDetails(false) : step === 2 ? reset : group ? () => setOpen(null) : undefined}>
      <Steps steps={STEPS} current={step} />

      {step === 1 && !group && (
        <>
          <Chips<Category> value={category} onChange={setCategory} options={[["All", "All"], ["Braids", "Braids"], ["Cornrows", "Cornrows"], ["Wigs", "Wigs"], ["Makeup", "Makeup"]]}
            covers={Object.fromEntries(Object.entries(categories).map(([k, x]) => [k, x.cover]))} />
          <Press onPress={() => setServiceId(CONSULT)} accessibilityLabel="Free 15-minute consult"
            style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, paddingLeft: 16, borderRadius: 22, backgroundColor: c.ink }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.butter, alignItems: "center", justifyContent: "center" }}><Icon name="chat" size={22} /></View>
            <View style={{ flex: 1 }}>
              <Body size={15} weight="bold" color={c.porcelain}>Not sure? Start with a chat</Body>
              <Body size={12} color={c.pink}>Free 15-minute consult, no fee</Body>
            </View>
            <Tag text="Free" bg={c.butter} fg={c.ink} />
          </Press>
          <View key={category} style={{ gap: 10 }}>
            {list.map((col, i) => <Enter key={col.slug} index={i}><CollectionRow col={col} onPress={() => setOpen(col.slug)} /></Enter>)}
          </View>
        </>
      )}

      {group && (
        <View key={group.slug} style={{ gap: 16 }}>
          <Enter>
            <Photo src={group.image.src} alt={group.image.alt} width={900} top="24%" style={{ height: 180, borderRadius: radius.card }} />
          </Enter>
          <Body size={14} leading={1.5} color={c.muted}>{group.blurb}</Body>
          <Enter index={1}>
            <Group>
              {group.variants.map((x) => (
                <Row key={x.id} title={x.name} hint={`${shortDuration(x.mins)}${x.note ? ` · ${x.note}` : ""}`} onPress={() => setServiceId(x.id)}
                  trailing={<Display size={19} color={c.rose}>{fmtPrice(x.price)}</Display>} />
              ))}
            </Group>
          </Enter>
          <Button tone="blush" title="See looks for this service" onPress={() => router.navigate({ pathname: "/lookbook", params: { q: group.title.split(/[ ,&]+/)[0] } })} />
        </View>
      )}

      {step > 1 && v && (
        <Enter style={[card, { flexDirection: "row", alignItems: "center", gap: 12, padding: 8, paddingRight: 14 }]}>
          <Photo src={serviceImage[v.collection.slug].src} alt="" width={200} style={{ width: 56, height: 56, borderRadius: 14 }} />
          <View style={{ flex: 1 }}>
            <Body size={14} weight="bold">{v.name}</Body>
            <Body size={12} color={c.muted} numberOfLines={1}>{v.collection.title.replace(/ Braids$/, "")} · {shortDuration(v.mins)} · {fmtPrice(v.price)}</Body>
            {step === 3 && date && time && <Body size={12} weight="semi" color={c.rose}>{prettyDate(date)}, {t12(time)}</Body>}
          </View>
          <Press onPress={reset} accessibilityLabel="Change style" hitSlop={14}><Body size={13} weight="bold" color={c.rose}>Change</Body></Press>
        </Enter>
      )}

      {step === 2 && v && (
        <>
          {!avail && !error && <Loading />}
          {avail && !date && <Body>This service needs more time than a day allows online, or the diary is full. Please contact Yuwa to arrange it.</Body>}
          {avail && date && <SlotPicker days={avail.days} date={date} time={time} onDate={(d) => { setDate(d); setTime(null); }} onTime={(t) => { setTime(t); setError(""); }} />}
          {avail && date && !time && <Body size={13} color={c.muted} style={{ textAlign: "center" }}>Tap a start time to continue.</Body>}
          {avail && <Button title="Join the waitlist" tone="blush" onPress={() => router.push({ pathname: "/waitlist", params: { service: String(v.id), from: date || avail.today } })} />}
          {problem}
          {!!error && !avail && <Button title="Try again" onPress={() => load(v.id)} />}
        </>
      )}

      {step === 3 && v && (
        <Enter style={{ gap: 18 }}>
          <View style={[card, { padding: 18, gap: 14 }]}>
            <Display size={19}>Your details</Display>
            <Field label="Full name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} autoComplete="name" textContentType="name" />
            <Field label="Email" value={form.email} onChangeText={(email) => setForm({ ...form, email })} autoComplete="email" keyboardType="email-address" autoCapitalize="none" />
            <Field label="Mobile" value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} autoComplete="tel" keyboardType="phone-pad" />
            <Field label="Extension colour" optional value={form.extensionColour} onChangeText={(extensionColour) => setForm({ ...form, extensionColour })} />
            <Field label="Notes" optional placeholder="Current style, anything we should know" value={form.notes} onChangeText={(notes) => setForm({ ...form, notes })} multiline />
            {offerFull && (
              <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
                <Body size={13} weight={"bold"} color={c.rose}>How much to pay now</Body>
                {([[false, fee ? `Booking fee, $${fee}` : "Nothing now"], [true, `Full price, $${v.price}`]] as const).map(([value, label]) => (
                  <Press key={label} onPress={() => setPayFull(value)} accessibilityRole="radio" accessibilityState={{ checked: payFull === value }}
                    style={[card, { borderColor: payFull === value ? c.rose : c.blush }]}><Body size={14}>{label}</Body></Press>
                ))}
              </View>
            )}
          </View>
          {fee > 0 && (
            <View style={{ backgroundColor: c.butter, borderRadius: radius.card, padding: 18, gap: 6 }}>
              <Display size={19}>Fee and cancelling</Display>
              {[...page.feeSummary, ...(offerFull ? [page.fullPayNote] : [])].map((line) => <Body key={line} size={13} leading={1.45}>• {line}</Body>)}
            </View>
          )}
          <Press onPress={() => { setAgreed(!agreed); setError(""); }} accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} sink={0.99}
            style={{ flexDirection: "row", gap: 12, minHeight: 44 }}>
            <Check on={agreed} />
            <Body size={13} leading={1.45} style={{ flex: 1 }}>I agree to the Terms &amp; Conditions and Privacy Policy{fee ? `, including the $${fee} booking fee and the ${settings.freeChangeHours}-hour cancellation rule` : ""}.</Body>
          </Press>
          <LegalLinks />
        </Enter>
      )}
    </Screen>
  );
}
