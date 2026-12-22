"use client";

import useSWR from "swr";

import { QrImage } from "@/components/general/QrImage";
import { fetcherGet } from "@/utils/fetcher";

// The code a volunteer saves or prints to share Census (#641)
export const ShareQr = ({ size }: { size?: number | string }) => {
  const { data } = useSWR<{ imageSrc: null | string; url: string }>(
    "/api/share-qr",
    fetcherGet
  );
  if (!data) return null;
  return (
    <QrImage
      alt="QR code to share Census"
      fileName="census-share-qr.png"
      image={data.imageSrc ?? undefined}
      size={size}
      value={data.url}
    />
  );
};
