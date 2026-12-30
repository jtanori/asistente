"use client";

import { useEffect, useState } from "react";
import { getVerticalPack, type VerticalPack } from "@ab/config";
import { api } from "@/lib/api";
import { normalizeLoadedConfig } from "@/lib/config-model";
import type { SettingsResponse } from "@/lib/types";

export interface PreviewSettingsContext {
  settings: SettingsResponse | null;
  pack: VerticalPack | null;
}

export function usePreviewSettings(): PreviewSettingsContext {
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [pack, setPack] = useState<VerticalPack | null>(null);

  useEffect(() => {
    let active = true;
    api<SettingsResponse>("settings")
      .then((data) => {
        if (!active) return;
        setSettings(data);
        const config = normalizeLoadedConfig(
          data.draft ?? data.published ?? {},
          "",
        );
        setPack(getVerticalPack(config.business.verticalId));
      })
      .catch(() => {
        // Preview examples fall back to generic labels when settings are unavailable.
      });
    return () => {
      active = false;
    };
  }, []);

  return { settings, pack };
}
