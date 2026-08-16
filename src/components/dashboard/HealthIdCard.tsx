"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { Download, QrCode, ShieldCheck } from "lucide-react";

interface HealthIdCardProps {
  name: string;
  healthId: string;
  bloodGroup?: string;
  dateOfBirth?: string;
}

export default function HealthIdCard({ name, healthId, bloodGroup, dateOfBirth }: HealthIdCardProps) {
  const [image, setImage] = useState("");

  useEffect(() => {
    void QRCode.toDataURL(`LIFERECORD:${healthId}`, { width: 300, margin: 1, color: { dark: "#0F172A", light: "#FFFFFF" } }).then(setImage);
  }, [healthId]);

  function downloadCard() {
    if (!image) return;
    const link = document.createElement("a");
    link.href = image;
    link.download = `${healthId}-qr.png`;
    link.click();
  }

  return <article className="overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-[#153d4e] to-primary p-5 text-white shadow-xl shadow-primary/15 sm:p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">LifeRecord patient card</p><h2 className="mt-2 text-xl font-bold sm:text-2xl">{name}</h2><p className="mt-1 font-mono text-sm tracking-wide text-white/75">{healthId}</p></div><div className="rounded-2xl bg-white/10 p-3"><QrCode size={24}/></div></div><div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div className="flex gap-7 text-sm"><div><p className="text-xs text-white/60">Blood group</p><p className="mt-1 font-semibold">{bloodGroup || "Not added"}</p></div><div><p className="text-xs text-white/60">Date of birth</p><p className="mt-1 font-semibold">{dateOfBirth || "Not added"}</p></div></div><div className="w-fit rounded-2xl bg-white p-2">{image ? <Image src={image} alt={`QR code for ${healthId}`} width={128} height={128} unoptimized className="h-28 w-28 sm:h-32 sm:w-32"/> : <div className="h-28 w-28 animate-pulse rounded-xl bg-slate-100 sm:h-32 sm:w-32"/>}</div></div><div className="mt-5 flex flex-col gap-3 border-t border-white/15 pt-4 sm:flex-row sm:items-center sm:justify-between"><p className="flex items-center gap-2 text-xs leading-5 text-white/70"><ShieldCheck size={15}/> QR code contains only your Health ID. Provider consent is still required.</p><button onClick={downloadCard} className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-white hover:text-primary-muted"><Download size={16}/> Download QR</button></div></article>;
}
