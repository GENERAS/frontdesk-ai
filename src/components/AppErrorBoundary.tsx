import React from "react";

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("FrontDesk runtime error:", error);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh w-full bg-white text-slate-900 flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center space-y-4 shadow-sm">
            <h1 className="text-xl font-semibold text-slate-900">
              FrontDesk Rwanda
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              This page ran into a problem on this browser. Please reload the
              page, or if you opened this link inside WhatsApp or another app,
              open it in Chrome or Safari.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                type="button"
                onClick={this.handleReload}
                className="min-h-[44px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
              >
                Reload page
              </button>
              <a
                href="https://frontdeskairwanda.vercel.app"
                className="min-h-[44px] px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold inline-flex items-center justify-center"
              >
                Go to home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
