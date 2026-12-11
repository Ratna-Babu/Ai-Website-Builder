import { requireUser, withErrors } from "@/lib/api";
import { getAvailableProviders } from "@/lib/ai/provider";

/** Which providers the current user can use, and their custom model ids. */
async function handleGET() {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const available = await getAvailableProviders(auth.user.id);
  const { data: keys } = await auth.supabase.from("api_keys_public").select("provider, model_ids");
  const customModels: Record<string, string[]> = {};
  for (const k of keys ?? []) if (k.model_ids?.length) customModels[k.provider] = k.model_ids;
  return Response.json({ available, customModels });
}

export const GET = withErrors(handleGET);
