"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { MapSite } from "@/components/community/site-map-loader";

// Tâm mặc định (miền Bắc Việt Nam) khi chưa có marker nào.
const DEFAULT_CENTER: [number, number] = [21.0, 105.5];

function makeIcon(count: number, selected: boolean) {
  const base =
    "display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;font:600 13px system-ui,sans-serif;border:2px solid #fff;box-shadow:0 4px 12px rgba(120,60,30,.35);transition:transform .2s;";
  const color = selected ? "background:#7c2d12;color:#fff;transform:scale(1.2);" : "background:#c2410c;color:#fff;";
  return L.divIcon({
    // Số đếm chỉ để nhìn; tên truy cập của nút lấy từ title/aria-label.
    html: `<div aria-hidden="true" style="${base}${color}">${count}</div>`,
    className: "",
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

/** Tự khớp khung nhìn với các marker; cuộn chuột chỉ phóng to khi bản đồ đang được focus. */
function MapBehavior({ sites }: { sites: MapSite[] }) {
  const map = useMap();

  useEffect(() => {
    if (sites.length === 0) return;
    if (sites.length === 1) {
      map.setView([sites[0].lat, sites[0].lng], 8);
      return;
    }
    map.fitBounds(L.latLngBounds(sites.map((s) => [s.lat, s.lng] as [number, number])), { padding: [40, 40], maxZoom: 9 });
  }, [map, sites]);

  useEffect(() => {
    const el = map.getContainer();
    const enable = () => map.scrollWheelZoom.enable();
    const disable = () => map.scrollWheelZoom.disable();
    el.addEventListener("focus", enable);
    el.addEventListener("blur", disable);
    return () => {
      el.removeEventListener("focus", enable);
      el.removeEventListener("blur", disable);
    };
  }, [map]);

  return null;
}

interface SiteMapProps {
  sites: MapSite[];
  selectedSlug: string | null;
  onSelect: (slug: string) => void;
}

export default function SiteMap({ sites, selectedSlug, onSelect }: SiteMapProps) {
  const icons = useMemo(
    () => new Map(sites.map((s) => [s.slug, makeIcon(s.specimenCount, s.slug === selectedSlug)])),
    [sites, selectedSlug],
  );

  return (
    <MapContainer
      center={DEFAULT_CENTER}
      zoom={6}
      scrollWheelZoom={false}
      // Trên điện thoại, một ngón để cuộn trang; hai ngón mới kéo/phóng bản đồ.
      dragging={!L.Browser.mobile}
      className="h-full w-full rounded-2xl"
      aria-label="Bản đồ các di chỉ"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapBehavior sites={sites} />
      {sites.map((s) => (
        <Marker
          key={s.slug}
          position={[s.lat, s.lng]}
          icon={icons.get(s.slug)}
          title={`${s.name}: ${s.specimenCount} hiện vật`}
          zIndexOffset={s.slug === selectedSlug ? 1000 : 0}
          eventHandlers={{
            click: () => onSelect(s.slug),
            add: (e) =>
              e.target.getElement()?.setAttribute("aria-label", `${s.name}, ${s.specimenCount} hiện vật`),
          }}
        />
      ))}
    </MapContainer>
  );
}
