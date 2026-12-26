"use server";

import { revalidatePath } from "next/cache";
import { apiUploadFirmware } from "@/lib/api";
import { redirectIfAuthError, requireSession } from "@/lib/auth";

export async function uploadFirmwareAction(formData: FormData) {
  const session = await requireSession();

  const version = String(formData.get("version") ?? "").trim();
  const notes = String(formData.get("release_notes") ?? "").trim();
  const mandatory = String(formData.get("is_mandatory") ?? "") === "true";
  const file = formData.get("file");

  if (!version) return { error: "A version label is required." };
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Attach the firmware binary to publish." };
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    await apiUploadFirmware(
      session.accessToken,
      new File([bytes], file.name, { type: file.type || "application/octet-stream" }),
      { version, release_notes: notes || undefined, is_mandatory: mandatory }
    );
    revalidatePath("/devices");
    return { success: true };
  } catch (err) {
    redirectIfAuthError(err instanceof Error ? err.message : undefined);
    return { error: err instanceof Error ? err.message : "Firmware upload failed" };
  }
}
