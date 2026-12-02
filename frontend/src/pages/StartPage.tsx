import { GraduationCap, ArrowRight } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Switch } from "../components/ui/switch";
import { Textarea } from "../components/ui/textarea";

interface StartPageProps {
  participantId: string;
  onParticipantIdChange: (v: string) => void;
  notes: string;
  onNotesChange: (v: string) => void;
  robotEnabled: boolean;
  onRobotEnabledChange: (v: boolean) => void;
  onStart: () => void;
}

export function StartPage(p: StartPageProps) {
  const canStart = p.participantId.trim() !== "";

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 font-sans text-slate-900 relative overflow-hidden p-4">
      {/* Same background blobs as the session screen */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vh] rounded-full bg-indigo-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[40vw] h-[40vh] rounded-full bg-emerald-300/20 blur-[120px]" />
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); if (canStart) p.onStart(); }}
        className="relative z-10 w-full max-w-xl bg-white/70 backdrop-blur-xl rounded-[24px] shadow-sm shadow-slate-200/50 border border-slate-200/60 p-8 space-y-6"
      >
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-indigo-500 to-purple-500 p-2.5 rounded-xl shadow-sm shadow-indigo-500/20">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-[22px] tracking-tight text-slate-800">Let's ace this!</h1>
            <p className="text-sm text-slate-500">Set up your study session</p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="pid">Participant ID</Label>
          <Input id="pid" placeholder="e.g. P1" value={p.participantId}
            onChange={(e) => p.onParticipantIdChange(e.target.value)} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">Study material <span className="text-slate-400 font-normal">(optional)</span></Label>
          <Textarea id="notes" rows={8} placeholder="Paste your study material here..."
            className="resize-none max-h-64" value={p.notes}
            onChange={(e) => p.onNotesChange(e.target.value)} />
        </div>

        {/* Researcher setting: switch the robot off for the "app only" condition */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div>
            <p className="text-sm font-medium text-slate-700">Robot</p>
            <p className="text-xs text-slate-500">Researcher setting</p>
          </div>
          <Switch checked={p.robotEnabled} onCheckedChange={p.onRobotEnabledChange} />
        </div>

        <Button type="submit" disabled={!canStart}
          className="w-full bg-indigo-600 hover:bg-indigo-700 rounded-xl h-11 font-semibold">
          Start Learning Session <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </form>
    </div>
  );
}
