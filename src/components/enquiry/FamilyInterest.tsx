import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ContactWorkspace } from '@/pages/tenant/TenantContactPage';

export function RegisterInterest({
  selection,
  label = 'Register interest',
}: {
  selection: FamilySelection;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) setOpen(v);
      }}
    >
      <DialogTrigger asChild>
        <Button className="h-auto min-h-12 whitespace-normal">
          {label}
          <ArrowRight aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent
        className="public-site z-[110] max-h-[92dvh] w-[calc(100%-1rem)] overflow-y-auto overscroll-contain p-4 sm:max-w-xl sm:p-6"
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <DialogTitle className="pr-6 text-xl">Register interest</DialogTitle>
        <DialogDescription className="rounded-xl border border-primary/10 bg-primary/5 p-3 text-foreground">
          <strong className="block">{selection.title}</strong>
          {selection.details}
        </DialogDescription>
        <ContactWorkspace family={selection} onBusy={setBusy} />
      </DialogContent>
    </Dialog>
  );
}
import type { FamilySelection } from './FamilyForm';
