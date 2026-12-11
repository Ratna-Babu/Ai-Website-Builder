"use client";

import { NetlifyConnect, useNetlify } from "@/components/deploy/netlify-connect";

export function DeploySettings() {
  const { status, setStatus } = useNetlify();
  return (
    <div className="max-w-xl space-y-6">
      <NetlifyConnect status={status} onChange={setStatus} />
      <div className="space-y-3 text-sm text-muted-foreground">
        <p className="label-mono">How publishing works</p>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Forgely runs a production build (<code className="font-mono text-xs">vite build</code>) inside your browser.</li>
          <li>The output is zipped on the server and uploaded to a site in your own Netlify account.</li>
          <li>Each project gets one site, so publishing again updates the same URL.</li>
        </ol>
        <p>You can rename the site, add a custom domain, or delete it any time from your Netlify dashboard.</p>
      </div>
    </div>
  );
}
