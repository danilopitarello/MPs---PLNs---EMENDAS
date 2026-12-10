import React, { useState, useEffect } from "react";
import { User } from "lucide-react";

interface AvatarParlamentarProps {
  foto?: string;
  nome: string;
  casa?: string;
  className?: string;
}

function normalizarUrlFoto(url?: string): string | undefined {
  if (!url) return undefined;
  let f = url.trim();
  if (f.startsWith("http://")) {
    f = f.replace("http://", "https://");
  }
  if (f.includes("www.senado.leg.br/senadores/img/fotos-oficiais/senador")) {
    const match = f.match(/senador(\d+)\.jpg/);
    if (match && match[1]) {
      f = `https://legis.senado.leg.br/senadores/fotos-oficiais/${match[1]}`;
    }
  }
  return f;
}

export const AvatarParlamentar: React.FC<AvatarParlamentarProps> = ({ 
  foto, 
  nome, 
  casa,
  className = "w-10 h-10" 
}) => {
  const [srcAtual, setSrcAtual] = useState<string | undefined>(() => normalizarUrlFoto(foto));
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    setFalhou(false);
    setSrcAtual(normalizarUrlFoto(foto));
  }, [foto]);

  const handleErro = () => {
    if (srcAtual && !srcAtual.startsWith("/api/parlamentares/foto") && (srcAtual.startsWith("http://") || srcAtual.startsWith("https://"))) {
      // Tenta fallback transparente via proxy seguro da API
      setSrcAtual(`/api/parlamentares/foto?url=${encodeURIComponent(srcAtual)}`);
    } else {
      setFalhou(true);
    }
  };

  const iniciais = (nome || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  if (!srcAtual || falhou) {
    return (
      <div 
        className={`${className} rounded-full border border-slate-200 overflow-hidden ${
          casa === 'CAMARA' ? 'bg-emerald-100 text-emerald-900' : 'bg-blue-100 text-blue-900'
        } flex items-center justify-center font-bold text-xs shrink-0 shadow-sm`}
        title={nome}
      >
        {iniciais || <User className="w-5 h-5 text-slate-500" />}
      </div>
    );
  }

  return (
    <div className={`${className} rounded-full border border-slate-200 overflow-hidden bg-slate-100 shrink-0 shadow-sm`}>
      <img 
        src={srcAtual} 
        alt={nome}
        className="w-full h-full object-cover"
        referrerPolicy="no-referrer"
        onError={handleErro}
        loading="lazy"
      />
    </div>
  );
};
