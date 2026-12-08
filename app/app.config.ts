export default {
  ui: {
    badge: {
      defaultVariants: {
        variant: "subtle",
      },
    },
    modal: {
      slots: {
        overlay: "fixed inset-0 bg-ink-950/45 backdrop-blur-sm",
        content: "fixed bg-default divide-y divide-default flex flex-col focus:outline-none",
        header: "flex items-center gap-2 p-6 min-h-20",
        body: "flex-1 overflow-y-auto p-6",
        footer: "flex items-center gap-3 p-4 sm:px-6 bg-muted/60",
        title: "text-xl font-bold text-highlighted",
        description: "mt-1 text-muted text-sm",
        close: "absolute top-4 end-4",
      },
      variants: {
        fullscreen: {
          false: {
            content: "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] max-w-[35rem] max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-4rem)] rounded-[14px] shadow-lg ring ring-default overflow-hidden",
          },
        },
      },
    },
  },
};
