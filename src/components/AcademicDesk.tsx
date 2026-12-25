import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const brands: Record<string, string> = {"unipathway": "UniPathway"};
type Access = { org: string; tenant: string; uid: string; role: string };
type Grant = { tenant: string; role: string; active: boolean };
function Desk({ access }: { access: Access }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const port = useRef<MessagePort | null>(null);
  const [opened, setOpened] = useState(false);
  const de = access.org === "traindirekt";
  const title =
    brands[access.org] + (de ? " · Meine Kurse" : " · My programmes");
  useEffect(
    () => () => {
      port.current?.close();
    },
    [],
  );
  function connect(frame: HTMLIFrameElement) {
    if (!frame.contentWindow || !dialog.current?.open) return;
    port.current?.close();
    const channel = new MessageChannel();
    port.current = channel.port1;
    channel.port1.onmessage = async ({ data }) => {
      const { id, path, body, binary } = data;
      const reply = (packet: object) => {
        if (port.current === channel.port1)
          channel.port1.postMessage({ id, ...packet });
      };
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (
          !session ||
          session.user.id !== access.uid ||
          port.current !== channel.port1
        )
          throw Error();
        const response = await supabase.functions.invoke("academic-desk", {
          body: { ...access, path, payload: body },
        });
        if (response.error) {
          reply({
            error:
              response.error.context?.status === 409
                ? "conflict"
                : "unavailable",
          });
          return;
        }
        if (binary && !(response.data instanceof Blob)) throw Error();
        reply({ data: response.data });
      } catch {
        reply({ error: "unavailable" });
      }
    };
    frame.contentWindow.postMessage("academic-v1", location.origin, [
      channel.port2,
    ]);
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="my-2 inline-flex min-h-11 max-w-full items-center rounded-lg border bg-background px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted focus-visible:ring-2"
        onClick={() => {
          dialog.current?.showModal();
          setOpened(true);
        }}
      >
        {title}
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        onClose={() => {
          port.current?.close();
          port.current = null;
          setOpened(false);
        }}
        className="m-auto w-full max-w-5xl rounded-xl border bg-background p-0 text-foreground backdrop:bg-black/60"
      >
        <div className="flex min-h-14 items-center justify-between gap-3 border-b px-4">
          <strong>{title}</strong>
          <button
            type="button"
            className="min-h-11 rounded-lg border px-3"
            onClick={() => dialog.current?.close()}
          >
            {de ? "Schließen" : "Close"}
          </button>
        </div>
        {opened && (
          <iframe
            title={title}
            className="block h-[78dvh] w-full border-0"
            referrerPolicy="no-referrer"
            src="/academic-desk/index.html"
            onLoad={(e) => connect(e.currentTarget)}
          />
        )}
      </dialog>
    </>
  );
}
export default function AcademicDesk({ centre }: { centre?: string }) {
  const [grants, setGrants] = useState<Access[]>([]);
  useEffect(() => {
    if (typeof supabase.auth?.onAuthStateChange !== "function") return;
    let alive = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      const user = session?.user;
      const map = user?.app_metadata?.["academic_delivery"] as
        Record<string, Grant> | undefined;
      const next: Access[] = [];
      if (user && map)
        for (const org of Object.keys(brands)) {
          const g = map[org];
          if (
            g?.active === true &&
            g.tenant &&
            g.role &&
            (!centre || centre === g.tenant)
          )
            next.push({ org, tenant: g.tenant, uid: user.id, role: g.role });
        }
      setGrants(next);
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, [centre]);
  return (
    <>
      {grants.map((access) => (
        <Desk key={JSON.stringify(access)} access={access} />
      ))}
    </>
  );
}
