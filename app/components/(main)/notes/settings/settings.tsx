"use client";

import { useEffect, useState } from "react";
import {
  ChevronDown,
  Loader2,
  Settings,
  UploadCloudIcon,
  X,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { CategoryItem } from "@/app/actions/(main)/notes/categories/category";
import { BackupMyData, GetLastBackup } from "@/app/actions/shared/backup/backup-req";
import CategoryManager from "../categories/category-manager";
import { useToast } from "@/app/components/shared/ui/toast";


type SettingsPanelProps = {
  categories: CategoryItem[];
  onClose: () => void;
  onChanged: () => Promise<void>;
};

// Cache backup info while this browser session is alive. This is an
// in-memory (not localStorage) cache, so it already can't leak to a
// different browser — but if the SAME browser logs out and a different user
// logs back in without a full page reload, this module-level variable would
// still hold the previous user's cached value. resetClientCaches() is called
// on logout (see the Logout button) to guard against exactly that.
let cachedLastBackup: string | null | undefined = undefined;
let backupInfoPromise: Promise<string | null> | null = null;

export const resetClientCaches = () => {
  cachedLastBackup = undefined;
  backupInfoPromise = null;
};

const getCachedLastBackup = async (): Promise<string | null> => {
  // Already loaded
  if (cachedLastBackup !== undefined) {
    return cachedLastBackup;
  }

  // Prevent multiple simultaneous requests
  if (backupInfoPromise) {
    return backupInfoPromise;
  }

  backupInfoPromise = (async () => {
    try {
      const res = await GetLastBackup();

      if (res.success && res.backup?.modifiedTime) {
        cachedLastBackup = res.backup.modifiedTime;
      } else {
        cachedLastBackup = null;
      }
    } catch {
      cachedLastBackup = null;
    } finally {
      backupInfoPromise = null;
    }

    return cachedLastBackup;
  })();

  return backupInfoPromise;
};

const SettingsPanel = ({
  categories,
  onClose,
  onChanged,
}: SettingsPanelProps) => {
  const toast = useToast();

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(
    {},
  );

  const [backupLoading, setBackupLoading] = useState(false);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [backupInfoLoading, setBackupInfoLoading] = useState(true);

  const toggleSection = (section: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const isOpen = (section: string) => !!openSections[section];

  const fetchLastBackup = async () => {
    setBackupInfoLoading(true);

    try {
      const backup = await getCachedLastBackup();
      setLastBackup(backup);
    } finally {
      setBackupInfoLoading(false);
    }
  };

  useEffect(() => {
    fetchLastBackup();
  }, []);

  const handleBackup = async () => {
    if (backupLoading) return;

    setBackupLoading(true);

    try {
      const res = await BackupMyData();

      toast(res.message, res.success ? "success" : "error");

      if (res.success) {
        // Update cache after creating a new backup
        cachedLastBackup = null;

        // Fetch the new backup time
        const newBackup = await GetLastBackup();

        if (newBackup.success && newBackup.backup?.modifiedTime) {
          cachedLastBackup = newBackup.backup.modifiedTime;
          setLastBackup(newBackup.backup.modifiedTime);
        } else {
          cachedLastBackup = null;
          setLastBackup(null);
        }
      }
    } finally {
      setBackupLoading(false);
    }
  };

  const formatBackupTime = (value: string) => {
    return formatDistanceToNow(new Date(value), {
      addSuffix: true,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="absolute left-1/2 right-1/2 top-0 flex min-h-dvh w-full max-w-md -translate-x-1/2 flex-col border-zinc-800 bg-zinc-950 shadow-2xl sm:top-5 sm:min-h-96"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900">
              <Settings size={18} className="text-zinc-300" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-white">Settings</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-900 hover:text-white"
            aria-label="Close settings"
          >
            <X size={19} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Categories */}
          <div className="border-b border-zinc-800">
            <button
              type="button"
              onClick={() => toggleSection("categories")}
              className="flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-zinc-900/60"
            >
              <p className="text-sm font-medium text-zinc-200">Categories</p>

              <ChevronDown
                size={17}
                className={`text-zinc-500 transition-transform ${
                  isOpen("categories") ? "rotate-180" : ""
                }`}
              />
            </button>

            {isOpen("categories") && (
              <div className="px-5 pb-5">
                <CategoryManager
                  categories={categories}
                  onChanged={onChanged}
                  embedded
                />
              </div>
            )}
          </div>

          {/* Backup */}
          <div className="flex items-center justify-between gap-4 border-b border-zinc-800 px-4 py-2">
            <button
              type="button"
              onClick={handleBackup}
              disabled={backupLoading}
              className="flex shrink-0 items-center gap-2 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {backupLoading ? (
                <Loader2 size={13} className="my-0.5 animate-spin" />
              ) : (
                <>
                  Backup
                  <UploadCloudIcon size={13} />
                </>
              )}
            </button>

            <div className="flex items-center justify-between">
              <p className="text-xs text-zinc-300">
                {backupInfoLoading
                  ? "Checking..."
                  : lastBackup
                    ? formatBackupTime(lastBackup)
                    : "No backup yet"}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};

export default SettingsPanel;
