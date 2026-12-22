import * as Location from "expo-location";
import React, { useEffect, useState } from "react";
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const API_BASE = "http://192.168.0.3:3001";

export default function App() {
  const [intel, setIntel] = useState<{
    town?: string;
    lga?: string;
    state?: string;
    weatherAdvisory?: { headline: string; summary: string };
  } | null>(null);
  const [status, setStatus] = useState("Locking GPS...");

  const loadLocalIntel = async () => {
    try {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      let lat = 6.5244;
      let lng = 3.3792;
      if (perm === "granted") {
        const pos = await Location.getCurrentPositionAsync({});
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      }
      const res = await fetch(`${API_BASE}/api/location-intel?lat=${lat}&lng=${lng}`);
      if (res.ok) {
        setIntel(await res.json());
        setStatus("LIVE");
      }
    } catch {
      setStatus("Offline — check Wi-Fi");
    }
  };

  useEffect(() => {
    loadLocalIntel();
  }, []);

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.title}>NAIJA PULSE OS // ANDROID</Text>
        <Text style={styles.sub}>{status}</Text>
        {intel && (
          <View style={styles.card}>
            <Text style={styles.zone}>
              {intel.town}, {intel.lga} · {intel.state}
            </Text>
            {intel.weatherAdvisory && (
              <Text style={styles.adv}>{intel.weatherAdvisory.summary}</Text>
            )}
          </View>
        )}
        <TouchableOpacity style={styles.btn} onPress={loadLocalIntel}>
          <Text style={styles.btnText}>REFRESH GPS PULSE</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#020617" },
  body: { padding: 20 },
  title: { color: "#34d399", fontSize: 18, fontWeight: "bold" },
  sub: { color: "#94a3b8", marginTop: 4, marginBottom: 16 },
  card: { backgroundColor: "#0f172a", padding: 16, borderRadius: 12, marginBottom: 16 },
  zone: { color: "#ffffff", fontSize: 16, fontWeight: "bold" },
  adv: { color: "#67e8f9", marginTop: 8, lineHeight: 20 },
  btn: { backgroundColor: "#10b981", padding: 14, borderRadius: 10, alignItems: "center" },
  btnText: { color: "#020617", fontWeight: "bold" },
});
