import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { MorseEngine } from "./components/MorseEngine";
import { PinPad, Shell } from "./components/ui";
import { AlertPage } from "./pages/AlertPage";
import { ArmPage } from "./pages/ArmPage";
import { BeaconPage } from "./pages/BeaconPage";
import { ChannelsPage } from "./pages/ChannelsPage";
import { CamouflagePage } from "./pages/CamouflagePage";
import { CommunityPage } from "./pages/CommunityPage";
import { EvidencePage } from "./pages/EvidencePage";
import { AccompanimentPage } from "./pages/AccompanimentPage";
import { CalibrationPage } from "./pages/CalibrationPage";
import { HomePage } from "./pages/HomePage";
import { IncidentPage } from "./pages/IncidentPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { MeshPage } from "./pages/MeshPage";
import { ProfilsPage } from "./pages/ProfilsPage";
import { JourneyPage } from "./pages/JourneyPage";
import { RhythmPage } from "./pages/RhythmPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ToolsPage } from "./pages/ToolsPage";
import { VerifyPage } from "./pages/VerifyPage";
import { WatchPage } from "./pages/WatchPage";
import { MorePage } from "./components/ui";
import { useVigie, VigieProvider } from "./state";

function Frame({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}

function CancelGate() {
  const { cancelUntil, submitCancelPin, confirmSend } = useVigie();
  const [left, setLeft] = useState(10);
  useEffect(() => {
    if (!cancelUntil) return;
    const timer = window.setInterval(() => setLeft(Math.max(0, Math.ceil((cancelUntil - Date.now()) / 1000))), 200);
    return () => window.clearInterval(timer);
  }, [cancelUntil]);
  if (!cancelUntil) return null;
  return (
    <div className="overlay">
      <div className="sheet">
        <p className="kicker">Rythme reconnu</p>
        <h2>Alerte dans {left} s</h2>
        <p className="lede">L'appel et le SMS partent à la fin du compte à rebours. Le PIN normal annule tout. Le PIN de contrainte affiche une annulation et lance quand même le suivi.</p>
        <PinPad onSubmit={submitCancelPin} />
        <button type="button" className="btn-danger" style={{ marginTop: "0.6rem" }} onClick={confirmSend}>Envoyer maintenant</button>
      </div>
    </div>
  );
}

function AppRoutes() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, "");
  return (
    <BrowserRouter basename={basename}>
      <MorseEngine />
      <CancelGate />
      <Routes>
        <Route path="/watch/:code" element={<WatchPage />} />
        <Route path="/camouflage" element={<CamouflagePage />} />
        <Route path="/" element={<Frame><HomePage /></Frame>} />
        <Route path="/armer" element={<Frame><ArmPage /></Frame>} />
        <Route path="/rythme" element={<Frame><RhythmPage /></Frame>} />
        <Route path="/alerte" element={<Frame><AlertPage /></Frame>} />
        <Route path="/communaute" element={<Frame><CommunityPage /></Frame>} />
        <Route path="/lieux" element={<Frame><CommunityPage placesFirst /></Frame>} />
        <Route path="/preuves" element={<Frame><EvidencePage /></Frame>} />
        <Route path="/outils" element={<Frame><ToolsPage /></Frame>} />
        <Route path="/trajet" element={<Frame><JourneyPage /></Frame>} />
        <Route path="/verifier" element={<Frame><VerifyPage /></Frame>} />
        <Route path="/reglages" element={<Frame><SettingsPage /></Frame>} />
        <Route path="/plus" element={<Frame><MorePage /></Frame>} />
        <Route path="/profils" element={<Frame><ProfilsPage /></Frame>} />
        <Route path="/etalonner" element={<Frame><CalibrationPage /></Frame>} />
        <Route path="/accompagnement" element={<Frame><AccompanimentPage /></Frame>} />
        <Route path="/relais" element={<Frame><MeshPage /></Frame>} />
        <Route path="/incident" element={<Frame><IncidentPage /></Frame>} />
        <Route path="/canaux" element={<Frame><ChannelsPage /></Frame>} />
        <Route path="/balise" element={<Frame><BeaconPage /></Frame>} />
        <Route path="/activer" element={<Frame><OnboardingPage /></Frame>} />
      </Routes>
    </BrowserRouter>
  );
}

export function App() {
  return (
    <VigieProvider>
      <AppRoutes />
    </VigieProvider>
  );
}
