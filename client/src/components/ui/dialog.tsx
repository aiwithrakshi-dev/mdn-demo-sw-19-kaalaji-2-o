/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { cn } from "@/lib/utils";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";
import * as React from "react";

const DialogCompositionContext = React.createContext<{
  isComposing: () => boolean;
  setComposing: (value: boolean) => void;
  justEndedComposing: () => boolean;
  markCompositionEnd: () => void;
}>({
  isComposing: () => false,
  setComposing: (_composing: boolean) => {},
  justEndedComposing: () => false,
  markCompositionEnd: () => {},
});
export const useDialogComposition = () => React.useContext(DialogCompositionContext);

function Dialog(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const composing = React.useRef(false);
  const ended = React.useRef(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const value = React.useMemo(() => ({
    isComposing: () => composing.current,
    setComposing: (next: boolean) => { composing.current = next; },
    justEndedComposing: () => ended.current,
    markCompositionEnd: () => {
      ended.current = true;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => { ended.current = false; }, 150);
    },
  }), []);
  return <DialogCompositionContext.Provider value={value}><DialogPrimitive.Root {...props} /></DialogCompositionContext.Provider>;
}
function DialogTrigger(props: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}
function DialogPortal(props: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal {...props} />;
}
function DialogClose(props: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}
function DialogOverlay({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return <DialogPrimitive.Overlay data-slot="dialog-overlay" className={cn("kj-dialog-overlay", className)} {...props} />;
}
function DialogContent({ className, children, showCloseButton = true, onEscapeKeyDown, ...props }: React.ComponentProps<typeof DialogPrimitive.Content> & { showCloseButton?: boolean }) {
  const { isComposing } = useDialogComposition();
  return <DialogPortal><DialogOverlay /><DialogPrimitive.Content
    data-slot="dialog-content"
    className={cn("kj-dialog-content", className)}
    onEscapeKeyDown={event => {
      if (event.isComposing || isComposing()) { event.preventDefault(); return; }
      onEscapeKeyDown?.(event);
    }} {...props}>
    {children}
    {showCloseButton && <DialogPrimitive.Close data-slot="dialog-close" className="kj-dialog-close" aria-label="Close dialog"><XIcon size={20} aria-hidden="true" /></DialogPrimitive.Close>}
  </DialogPrimitive.Content></DialogPortal>;
}
function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-header" className={cn("kj-dialog-header", className)} {...props} />;
}
function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-footer" className={cn("kj-dialog-footer", className)} {...props} />;
}
function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn("kj-dialog-title", className)} {...props} />;
}
function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description data-slot="dialog-description" className={cn("kj-dialog-description", className)} {...props} />;
}
export { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogOverlay, DialogPortal, DialogTitle, DialogTrigger };
