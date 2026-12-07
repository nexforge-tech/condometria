import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  CloudOff,
  Loader2,
  LogOut,
  RefreshCw,
  ScanLine,
  Upload,
  Wifi,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  SAMPLE_METER_PRESETS,
  simulateMeterPhotoOCR,
} from '../services/aiSimulationService';
import { AnaliseIALeitura } from '../types/domain';

type TechStep =
  | 'login'
  | 'condos'
  | 'blocks'
  | 'units'
  | 'capture'
  | 'confirm_photo'
  | 'ai_result';

export function TechMobileAppView() {
  const {
    db,
    currentUser,
    switchUser,
    updateLeitura,
    offlineMode,
    setOfflineMode,
    offlineQueue,
    addOfflineReading,
    syncOfflineQueue,
    notify,
  } = useApp();

  const tecnicos = db.usuarios.filter((u) => u.perfil === 'tecnico');
  const [loggedTechId, setLoggedTechId] = useState<string>(
    currentUser.perfil === 'tecnico' ? currentUser.id : tecnicos[0]?.id || ''
  );
  const [step, setStep] = useState<TechStep>(
    currentUser.perfil === 'tecnico' ? 'condos' : 'login'
  );

  const [selectedCondoId, setSelectedCondoId] = useState<string>('');
  const [selectedBlocoId, setSelectedBlocoId] = useState<string>('');
  const [selectedLeituraId, setSelectedLeituraId] = useState<string>('');

  // Capture & AI state
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string>('');
  const [capturedFileName, setCapturedFileName] = useState<string>('');
  const [selectedPresetId, setSelectedPresetId] = useState<string | undefined>(undefined);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AnaliseIALeitura | null>(null);
  const [confirmedDigits, setConfirmedDigits] = useState<number>(0);
  const [techNote, setTechNote] = useState<string>('');

  const loggedTech = useMemo(
    () => tecnicos.find((t) => t.id === loggedTechId) || tecnicos[0],
    [tecnicos, loggedTechId]
  );

  const assignedCondos = useMemo(() => {
    if (!loggedTech) return db.condominios;
    return db.condominios.filter((c) =>
      loggedTech.condominiosAtribuidosIds.includes(c.id)
    );
  }, [db.condominios, loggedTech]);

  // Active cycle for selected condo (prefer in-progress cycle)
  const activeCycle = useMemo(() => {
    const cycles = db.ciclos.filter((c) => c.condominioId === selectedCondoId);
    return cycles.find((c) => c.status !== 'concluido') || cycles[0];
  }, [db.ciclos, selectedCondoId]);

  const condoReadings = useMemo(() => {
    if (!activeCycle) return [];
    return db.leituras.filter((l) => l.cicloId === activeCycle.id);
  }, [db.leituras, activeCycle]);

  const blocksInCondo = useMemo(
    () => db.blocos.filter((b) => b.condominioId === selectedCondoId),
    [db.blocos, selectedCondoId]
  );

  const blockReadings = useMemo(() => {
    if (!selectedBlocoId) return condoReadings;
    return condoReadings.filter((l) => l.blocoId === selectedBlocoId);
  }, [condoReadings, selectedBlocoId]);

  const totalCondoCount = condoReadings.length;
  const completedCondoCount = condoReadings.filter((l) => l.status !== 'pendente').length;

  const selectedLeitura = useMemo(
    () => db.leituras.find((l) => l.id === selectedLeituraId) || null,
    [db.leituras, selectedLeituraId]
  );

  const unitMap = new Map(db.unidades.map((u) => [u.id, u]));
  const meterMap = new Map(db.medidores.map((m) => [m.id, m]));
  const blocoMap = new Map(db.blocos.map((b) => [b.id, b.nome]));
  const condoMap = new Map(db.condominios.map((c) => [c.id, c]));

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Câmera nativa indisponível neste navegador. Utilize o upload ou as fotos de campo abaixo.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setCameraError('Permissão de câmera recusada ou dispositivo sem câmera. Utilize o upload de imagem ou uma foto de campo.');
    }
  };

  const captureFromVideo = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 800;
    canvas.height = videoRef.current.videoHeight || 600;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setCapturedPhotoUrl(dataUrl);
      setCapturedFileName(`camera-${Date.now()}.jpg`);
      setSelectedPresetId(undefined);
      stopCamera();
      setStep('confirm_photo');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCapturedPhotoUrl(typeof reader.result === 'string' ? reader.result : '');
      setCapturedFileName(file.name);
      setSelectedPresetId(undefined);
      stopCamera();
      setStep('confirm_photo');
    };
    reader.readAsDataURL(file);
  };

  const handleSelectPresetPhoto = (presetId: string) => {
    const p = SAMPLE_METER_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setCapturedPhotoUrl(p.fotoUrl);
    setCapturedFileName(`${p.id}.jpg`);
    setSelectedPresetId(p.id);
    stopCamera();
    setStep('confirm_photo');
  };

  const handleSendToAI = async () => {
    if (!selectedLeitura) return;
    setAiLoading(true);
    setStep('ai_result');
    const meter = meterMap.get(selectedLeitura.medidorId);
    const res = await simulateMeterPhotoOCR({
      leituraAnterior: selectedLeitura.leituraAnterior,
      tipoMedidor: meter?.tipo || 'hidrometro',
      presetId: selectedPresetId,
      fileName: capturedFileName,
    });
    setAiResult(res);
    setConfirmedDigits(res.numeracaoIdentificada);
    setAiLoading(false);
  };

  const handleSaveAndNext = () => {
    if (!selectedLeitura) return;
    const condo = condoMap.get(selectedLeitura.condominioId);
    const unit = unitMap.get(selectedLeitura.unidadeId);

    if (offlineMode) {
      addOfflineReading({
        localId: `off-${Date.now()}`,
        leituraId: selectedLeitura.id,
        condominioNome: condo?.nome || '',
        unidadeNumero: unit?.numero || '',
        leituraAtual: Number(confirmedDigits),
        fotoUrl: capturedPhotoUrl,
        fotoNome: capturedFileName,
        observacaoTecnico: techNote,
        analiseIA: aiResult,
        registradaEm: new Date().toISOString(),
      });
      notify(`Unidade ${unit?.numero} salva localmente (fila offline).`);
    } else {
      const val = Number(confirmedDigits);
      const isLower = val < selectedLeitura.leituraAnterior;
      const lowConf = aiResult ? aiResult.confiancaPercentual < 85 : false;
      const consumo = isLower ? 0 : val - selectedLeitura.leituraAnterior;

      updateLeitura({
        ...selectedLeitura,
        leituraAtual: val,
        consumoCalculado: consumo,
        fotoUrl: capturedPhotoUrl,
        fotoNome: capturedFileName,
        observacaoTecnico: techNote,
        analiseIA: aiResult || undefined,
        dataLeitura: new Date().toISOString(),
        status: isLower ? 'inconsistencia' : lowConf ? 'aguardando_validacao' : 'aguardando_validacao',
      });
      notify(`Leitura da unid. ${unit?.numero} salva e enviada para validação!`);
    }

    // Auto-advance to next pending unit in block (or condo)
    const offlineIds = new Set(offlineQueue.map((q) => q.leituraId));
    const nextPending = blockReadings.find(
      (l) =>
        l.id !== selectedLeitura.id &&
        l.status === 'pendente' &&
        !offlineIds.has(l.id)
    );

    setCapturedPhotoUrl('');
    setAiResult(null);
    setTechNote('');
    setSelectedPresetId(undefined);

    if (nextPending) {
      setSelectedLeituraId(nextPending.id);
      setStep('capture');
    } else {
      setStep('units');
    }
  };

  const offlineMap = new Map(offlineQueue.map((o) => [o.leituraId, o]));

  return (
    <div className="space-y-4">
      {/* Desktop Context Bar for Reviewer / Demo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Aplicativo Mobile do Técnico de Campo
          </h1>
          <p className="text-xs text-slate-500">
            Fluxo mobile-first com captura de câmera, Leitura Inteligente por IA, modo offline e avanço automático.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setOfflineMode(!offlineMode)}
            className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              offlineMode
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {offlineMode ? (
              <>
                <CloudOff className="w-3.5 h-3.5" />
                Modo Offline Ativo
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5" />
                Online · Sincronização em tempo real
              </>
            )}
          </button>

          {offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setOfflineMode(false);
                syncOfflineQueue();
              }}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sincronizar ({offlineQueue.length})
            </button>
          )}
        </div>
      </div>

      {/* Responsive Mobile-First App Shell + Side Progress Desktop View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Mobile Frame / Full Width on Mobile */}
        <div className="lg:col-span-5 xl:col-span-4 mx-auto w-full max-w-[430px] bg-white border border-slate-300 rounded-3xl shadow-lg overflow-hidden flex flex-col min-h-[680px]">
          {/* Mobile Top App Bar (compact <=56px) */}
          <div className="h-14 px-4 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {step !== 'login' && step !== 'condos' && (
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    if (step === 'blocks') setStep('condos');
                    else if (step === 'units') setStep(blocksInCondo.length > 1 ? 'blocks' : 'condos');
                    else if (step === 'capture') setStep('units');
                    else if (step === 'confirm_photo') setStep('capture');
                    else if (step === 'ai_result') setStep('confirm_photo');
                  }}
                  className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-full hover:bg-slate-800"
                  aria-label="Voltar"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <span className="text-sm font-semibold truncate">
                {step === 'login' && 'CondoMetria Campo'}
                {step === 'condos' && 'Meus Condomínios'}
                {step === 'blocks' && (condoMap.get(selectedCondoId)?.nome || 'Blocos')}
                {step === 'units' && (blocoMap.get(selectedBlocoId) || 'Apartamentos')}
                {(step === 'capture' || step === 'confirm_photo' || step === 'ai_result') &&
                  `Unid. ${unitMap.get(selectedLeitura?.unidadeId || '')?.numero || ''}`}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[11px] font-mono text-slate-300">
                {offlineMode ? 'OFFLINE' : 'ONLINE'}
              </span>
              {step !== 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setStep('login');
                  }}
                  aria-label="Trocar técnico"
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-slate-300 hover:text-white"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile Viewport Content */}
          <div className="flex-1 p-4 space-y-4 overflow-y-auto bg-slate-50">
            {/* STEP 1: LOGIN */}
            {step === 'login' && (
              <div className="space-y-5 pt-4">
                <div className="text-center space-y-1">
                  <div className="w-12 h-12 rounded-2xl bg-blue-700 text-white flex items-center justify-center mx-auto mb-3">
                    <Camera className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">Acesso do Técnico</h2>
                  <p className="text-xs text-slate-500">
                    Selecione seu perfil de técnico para iniciar a rota de leituras em campo.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {tecnicos.map((tec) => (
                    <button
                      key={tec.id}
                      type="button"
                      onClick={() => setLoggedTechId(tec.id)}
                      className={`w-full min-h-[56px] p-3.5 rounded-2xl border text-left transition-colors flex items-center justify-between ${
                        loggedTechId === tec.id
                          ? 'bg-blue-50 border-blue-600'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{tec.nome}</div>
                        <div className="text-xs text-slate-500">
                          {tec.condominiosAtribuidosIds.length} condomínio(s) atribuído(s)
                        </div>
                      </div>
                      {loggedTechId === tec.id && (
                        <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    switchUser(loggedTechId);
                    setStep('condos');
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
                >
                  Entrar no Aplicativo
                </button>
              </div>
            )}

            {/* STEP 2: ASSIGNED CONDOS */}
            {step === 'condos' && (
              <div className="space-y-3">
                <div className="text-xs text-slate-500">
                  Olá, <span className="font-semibold text-slate-800">{loggedTech?.nome}</span>. Selecione o condomínio da rota:
                </div>

                {assignedCondos.map((c) => {
                  const cyc =
                    db.ciclos.find((x) => x.condominioId === c.id && x.status !== 'concluido') ||
                    db.ciclos.find((x) => x.condominioId === c.id);
                  const rList = cyc ? db.leituras.filter((l) => l.cicloId === cyc.id) : [];
                  const done = rList.filter((l) => l.status !== 'pendente').length;

                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCondoId(c.id);
                        const bs = db.blocos.filter((b) => b.condominioId === c.id);
                        if (bs.length > 1) {
                          setStep('blocks');
                        } else {
                          setSelectedBlocoId(bs[0]?.id || '');
                          setStep('units');
                        }
                      }}
                      className="w-full bg-white border border-slate-200 rounded-2xl p-4 text-left hover:border-blue-400 transition-colors space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-slate-900">{c.nome}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{c.endereco}</div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-mono tabular-nums">
                          <span className="text-slate-600">Progresso do ciclo</span>
                          <span className="font-semibold text-blue-700">
                            {done} de {rList.length} concluídos
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{
                              width: `${rList.length > 0 ? Math.round((done / rList.length) * 100) : 0}%`,
                            }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* STEP 3: SELECT BLOCK */}
            {step === 'blocks' && (
              <div className="space-y-3">
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5 text-xs">
                  <div className="text-slate-500">Progresso geral do condomínio</div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                    {completedCondoCount} de {totalCondoCount} apartamentos concluídos
                  </div>
                </div>

                {blocksInCondo.map((b) => {
                  const bReadings = condoReadings.filter((l) => l.blocoId === b.id);
                  const bDone = bReadings.filter((l) => l.status !== 'pendente').length;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setSelectedBlocoId(b.id);
                        setStep('units');
                      }}
                      className="w-full min-h-[64px] bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between hover:border-blue-400"
                    >
                      <div className="text-left">
                        <div className="text-sm font-semibold text-slate-900">{b.nome}</div>
                        <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                          {bDone} de {bReadings.length} concluídos
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            )}

            {/* STEP 4: APARTMENT LIST */}
            {step === 'units' && (
              <div className="space-y-3">
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      {condoMap.get(selectedCondoId)?.nome}
                    </span>
                    <span className="font-mono font-bold text-blue-700 tabular-nums">
                      {completedCondoCount} de {totalCondoCount}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{
                        width: `${
                          totalCondoCount > 0
                            ? Math.round((completedCondoCount / totalCondoCount) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
                  {blockReadings.map((l) => {
                    const u = unitMap.get(l.unidadeId);
                    const m = meterMap.get(l.medidorId);
                    const isOfflineQueued = offlineMap.has(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setSelectedLeituraId(l.id);
                          setCapturedPhotoUrl(l.fotoUrl || '');
                          setAiResult(l.analiseIA || null);
                          setConfirmedDigits(l.leituraAtual ?? l.leituraAnterior);
                          setStep('capture');
                        }}
                        className="w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50"
                      >
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            Unid. {u?.numero}
                          </div>
                          <div className="text-xs text-slate-500 font-mono">
                            {m?.codigoIdentificacao} · Ant: {l.leituraAnterior} m³
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isOfflineQueued ? (
                            <span className="text-xs font-medium text-amber-700">
                              Aguard. sync
                            </span>
                          ) : l.status === 'pendente' ? (
                            <span className="text-xs font-medium text-slate-500">Pendente</span>
                          ) : l.status === 'inconsistencia' ? (
                            <span className="text-xs font-medium text-red-700">Inconsistência</span>
                          ) : (
                            <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              {l.leituraAtual} m³
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 5: METER INFO + CAMERA CAPTURE */}
            {step === 'capture' && selectedLeitura && (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      {condoMap.get(selectedLeitura.condominioId)?.nome}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {blocoMap.get(selectedLeitura.blocoId)}
                    </span>
                  </div>
                  <div className="text-lg font-bold text-slate-900">
                    Apartamento {unitMap.get(selectedLeitura.unidadeId)?.numero}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500">Medidor</span>
                      <div className="font-mono font-semibold text-slate-900">
                        {meterMap.get(selectedLeitura.medidorId)?.codigoIdentificacao}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">Leitura anterior</span>
                      <div className="font-mono font-semibold text-slate-900">
                        {selectedLeitura.leituraAnterior} m³
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Camera Box */}
                {cameraActive ? (
                  <div className="bg-slate-950 rounded-2xl overflow-hidden space-y-3 p-3">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      className="w-full aspect-[4/3] object-cover rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={captureFromVideo}
                      className="w-full min-h-[48px] rounded-xl bg-blue-600 text-white text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <Camera className="w-5 h-5" />
                      Capturar Fotografia
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {cameraError && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                        {cameraError}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={startCamera}
                      className="w-full min-h-[48px] rounded-xl bg-slate-900 text-white text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <Camera className="w-5 h-5" />
                      Abrir Câmera do Dispositivo
                    </button>

                    <label className="w-full min-h-[48px] rounded-xl bg-white border border-slate-300 text-slate-800 text-sm font-medium flex items-center justify-center gap-2 cursor-pointer">
                      <Upload className="w-4 h-4" />
                      Enviar Foto da Galeria
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {/* Quick Field Samples for Demo */}
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-slate-600">
                    Simular captura de campo (fotos demonstrativas):
                  </div>
                  {SAMPLE_METER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPresetPhoto(preset.id)}
                      className="w-full min-h-[52px] p-3 bg-white border border-slate-200 rounded-xl text-left hover:border-blue-400 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {preset.label}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {preset.description}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 6: PREVIEW & CONFIRM PHOTO */}
            {step === 'confirm_photo' && selectedLeitura && (
              <div className="space-y-4">
                <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
                  <img
                    src={capturedPhotoUrl}
                    alt="Prévia do medidor"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="text-xs text-slate-600 text-center">
                  Verifique se os dígitos do hidrômetro estão nítidos antes de enviar para a IA.
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleSendToAI}
                    className="w-full min-h-[48px] rounded-xl bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <ScanLine className="w-5 h-5" />
                    Confirmar Imagem e Enviar para IA
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('capture')}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-medium"
                  >
                    Fotografar Novamente
                  </button>
                </div>
              </div>
            )}

            {/* STEP 7: AI RESULT, CONFIRM/ADJUST & SAVE */}
            {step === 'ai_result' && selectedLeitura && (
              <div className="space-y-4">
                {aiLoading ? (
                  <div className="py-16 text-center space-y-3">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-700 mx-auto" />
                    <div className="text-sm font-semibold text-slate-900">
                      Interpretando numeração com IA...
                    </div>
                    <p className="text-xs text-slate-500">
                      Analisando visor, qualidade da imagem e histórico da unidade.
                    </p>
                  </div>
                ) : (
                  <>
                    {capturedPhotoUrl && (
                      <div className="h-36 rounded-2xl overflow-hidden border border-slate-200">
                        <img
                          src={capturedPhotoUrl}
                          alt="Medidor fotografado"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">
                          Leitura reconhecida pela IA
                        </span>
                        {aiResult && (
                          <span
                            className={`font-mono font-semibold ${
                              aiResult.confiancaPercentual >= 85
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            Confiança {aiResult.confiancaPercentual}%
                          </span>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Confirme ou corrija os dígitos (m³)
                        </label>
                        <input
                          type="number"
                          value={confirmedDigits}
                          onChange={(e) => setConfirmedDigits(Number(e.target.value))}
                          className="w-full px-3 py-2.5 text-2xl font-bold font-mono tabular-nums text-slate-900 border border-slate-300 rounded-xl"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                        <div>
                          <span className="text-slate-500">Leitura anterior</span>
                          <div className="font-mono font-semibold text-slate-800">
                            {selectedLeitura.leituraAnterior} m³
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-500">Consumo calculado</span>
                          <div
                            className={`font-mono font-bold ${
                              confirmedDigits < selectedLeitura.leituraAnterior
                                ? 'text-red-700'
                                : 'text-blue-700'
                            }`}
                          >
                            {confirmedDigits - selectedLeitura.leituraAnterior} m³
                          </div>
                        </div>
                      </div>
                    </div>

                    {(confirmedDigits < selectedLeitura.leituraAnterior ||
                      aiResult?.alertaInconsistencia) && (
                      <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-800">
                        <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                        <span>
                          {confirmedDigits < selectedLeitura.leituraAnterior
                            ? 'Leitura inferior à anterior. Será enviada para análise de troca/inconsistência.'
                            : aiResult?.alertaInconsistencia}
                        </span>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Observação de campo (opcional)
                      </label>
                      <input
                        type="text"
                        value={techNote}
                        onChange={(e) => setTechNote(e.target.value)}
                        placeholder="Ex: Visor embaçado, acesso liberado..."
                        className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveAndNext}
                      className="w-full min-h-[48px] rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      {offlineMode
                        ? 'Salvar Offline e Próxima Unidade'
                        : 'Salvar Leitura e Avançar'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Companion Panel: Offline Queue & Live Field Summary */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Operação Offline e Fila de Sincronização
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ative o "Modo Offline Ativo" acima para simular leituras em subsolos sem internet e sincronize em lote depois.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                {offlineQueue.length} pendente(s)
              </span>
            </div>

            {offlineQueue.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                Nenhuma leitura aguardando sincronização local. Todas as coletas estão sincronizadas com a central.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {offlineQueue.map((item) => (
                  <div
                    key={item.localId}
                    className="px-4 py-3 flex items-center justify-between gap-4 bg-amber-50/40"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {item.condominioNome} · Unid. {item.unidadeNumero}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        Leitura capturada: {item.leituraAtual} m³ ·{' '}
                        {new Date(item.registradaEm).toLocaleTimeString('pt-BR')}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-amber-800 whitespace-nowrap">
                      Aguardando envio
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-500" />
              <h3 className="text-sm font-semibold text-slate-900">
                Roteiro Sugerido no App do Técnico
              </h3>
            </div>
            <ol className="text-xs text-slate-600 space-y-1.5 list-decimal pl-4">
              <li>
                Faça login como <strong>Carlos Eduardo Souza</strong> e selecione{' '}
                <strong>Residencial Parque das Águas</strong>.
              </li>
              <li>
                Acesse a <strong>Torre B · Jatobá</strong> onde os apartamentos 205 a 208 estão pendentes.
              </li>
              <li>
                Selecione uma unidade, tire uma foto pela câmera ou escolha uma das capturas de campo simuladas.
              </li>
              <li>
                Envie para análise da IA, confira a numeração e clique em{' '}
                <strong>Salvar Leitura e Avançar</strong> — o aplicativo avança automaticamente para a próxima unidade pendente.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
