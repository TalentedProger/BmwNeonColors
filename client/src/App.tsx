import { useState } from "react";
import "@fontsource/inter";
import Preloader from "./components/Preloader";

function App() {
  const [loadingComplete, setLoadingComplete] = useState(false);

  const handlePreloaderComplete = () => {
    setLoadingComplete(true);
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      {!loadingComplete ? (
        <Preloader onComplete={handlePreloaderComplete} />
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
            background: 'linear-gradient(135deg, #0B0B0D 0%, #1a1a2e 100%)',
            color: '#0066B1',
            fontSize: '2rem',
            fontWeight: 'bold',
            textAlign: 'center',
            padding: '2rem'
          }}
        >
          <div>
            <h1 style={{ marginBottom: '1rem', fontSize: '3rem' }}>BMW Experience</h1>
            <p style={{ fontSize: '1.5rem', color: '#D6D6D6' }}>
              Загрузка завершена
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
