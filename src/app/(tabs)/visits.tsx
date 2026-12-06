// The next booking big, the rest as short rows. Tap one to see what to do with it.
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Notice, Progress, Segmented, StatusPill, card } from "@/components/blocks";
import { Empty } from "@/components/browse";
import { Icon } from "@/components/icon";
import { Enter } from "@/components/motion";
import { Screen } from "@/components/screen";
import { Body, Button, Display, Label, Photo, Press } from "@/components/ui";
import { serviceImage } from "@/content/images";
import { useContent } from "@/lib/content";
import { dateParts, prettyDate, shortDuration, t12 } from "@/lib/format";
import { useStore, type Visit } from "@/lib/store";
import { checkoutAmount } from "@/lib/visit-payment";
import { isUpcoming, soonestFirst, useRefreshVisits } from "@/lib/visits";
import { c, radius } from "@/theme";

const open = (ref: string, action?: "move") => router.push({ pathname: "/visit/[ref]", params: action ? { ref, action } : { ref } });
const shown = (visit: Visit) => (!isUpcoming(visit) && visit.status === "confirmed" ? "done" : visit.status);

function Hero({ visit }: { visit: Visit }) {
  const { findVariant } = useContent();
  const v = findVariant(visit.serviceId);
  if (!v) return null;
  const p = dateParts(visit.date);
  const prep = v.collection.prep.length;
  const canMove = visit.status === "confirmed" && visit.canReschedule;
  return (
    <View style={[card, { padding: 8, gap: 14 }]}>
      <Press onPress={() => open(visit.ref)} sink={0.98} accessibilityLabel={`${v.name}, ${prettyDate(visit.date)} at ${t12(visit.time)}`} style={{ gap: 14 }}>
        <View>
          <Photo src={serviceImage[v.collection.slug].src} alt="" width={800} top="22%" style={{ height: 170, borderRadius: 18 }} />
          <View style={{ position: "absolute", left: 10, top: 10, backgroundColor: c.porcelain, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, alignItems: "center" }}>
            <Display size={24} leading={1.12}>{p.day}</Display>
            <Label size={9} color={c.rose}>{p.month}</Label>
          </View>
          <View style={{ position: "absolute", right: 10, top: 10 }}><StatusPill status={shown(visit)} /></View>
        </View>
        <View style={{ paddingHorizontal: 8, gap: 8 }}>
          <View>
            <Body size={12} color={c.muted}>{v.collection.title}</Body>
            <Display size={22}>{v.name}</Display>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Icon name="calendar" size={16} color={c.rose} /><Body size={13}>{prettyDate(visit.date)}</Body></View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Icon name="clock" size={16} color={c.rose} /><Body size={13}>{t12(visit.time)} · {shortDuration(v.mins)}</Body></View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Progress value={prep ? visit.prepDone.length / prep : 0} style={{ flex: 1 }} />
            <Body size={12} weight="semi" color={c.muted}>Prep {visit.prepDone.length}/{prep}</Body>
          </View>
        </View>
      </Press>
      <View style={{ flexDirection: "row", gap: 8, paddingBottom: 2 }}>
        {canMove && <Button tone="blush" title="Reschedule" onPress={() => open(visit.ref, "move")} style={{ flex: 1 }} />}
        <Button title={visit.status === "pending" ? `Pay $${checkoutAmount(visit)}` : "Open booking"} trailing="arrow" onPress={() => open(visit.ref)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function VisitRow({ visit }: { visit: Visit }) {
  const { findVariant } = useContent();
  const v = findVariant(visit.serviceId);
  return (
    <Press onPress={() => open(visit.ref)} sink={0.98} accessibilityLabel={`${v?.name ?? "Appointment"}, ${prettyDate(visit.date)}`}
      style={[card, { flexDirection: "row", alignItems: "center", gap: 12, padding: 8 }]}>
      <View style={{ width: 72, height: 80, borderRadius: 16, overflow: "hidden", backgroundColor: c.dusty }}>
        {v && <Photo src={serviceImage[v.collection.slug].src} alt="" width={240} style={{ flex: 1 }} />}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <StatusPill status={shown(visit)} />
        <Body size={15} weight="semi" numberOfLines={1}>{v?.name ?? "Appointment"}</Body>
        <Body size={12} color={c.muted}>{prettyDate(visit.date)} · {t12(visit.time)}</Body>
      </View>
      {visit.status === "pending" && isUpcoming(visit) ? (
        <View style={{ height: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.ink, justifyContent: "center", marginRight: 6 }}>
          <Body size={13} weight="bold" color={c.butter}>Pay ${checkoutAmount(visit)}</Body>
        </View>
      ) : <View style={{ marginRight: 8 }}><Icon name="next" size={18} color={c.muted} /></View>}
    </Press>
  );
}

export default function Visits() {
  const { visits, ready } = useStore();
  const { offline, refreshing, pull } = useRefreshVisits();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const upcoming = visits.filter(isUpcoming).sort(soonestFirst);
  const past = visits.filter((v) => !isUpcoming(v)).sort(soonestFirst).reverse();
  const list = tab === "upcoming" ? upcoming : past;

  return (
    <Screen title="My visits" subtitle="Tap a booking to change it" refreshing={refreshing} onRefresh={pull} gap={18}>
      <Segmented value={tab} onChange={setTab} options={[["upcoming", `Upcoming · ${upcoming.length}`], ["past", `Past · ${past.length}`]]} />
      <Button title="Find my booking" tone="blush" onPress={() => router.push("/find-booking")} />
      {offline && <Notice icon="info">Couldn&apos;t check for updates. Showing what was saved.</Notice>}
      <View key={tab} style={{ gap: 14 }}>
        {list.map((v, i) => <Enter key={v.ref} index={i}>{tab === "upcoming" && i === 0 ? <Hero visit={v} /> : <VisitRow visit={v} />}</Enter>)}
        {ready && list.length === 0 && (
          <Empty title={tab === "upcoming" ? "Nothing booked yet" : "No past visits"} text="Your bookings and prep lists appear here.">
            <Button title="Book a visit" arrow onPress={() => router.navigate("/book")} style={{ alignSelf: "stretch" }} />
            <Button tone="blush" title="Browse looks" onPress={() => router.navigate("/lookbook")} style={{ alignSelf: "stretch" }} />
          </Empty>
        )}
      </View>
    </Screen>
  );
}
