import { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, History, Trash2, ArrowRightLeft, Info, Sprout, Ruler, Plus, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

// ─── Unit definitions ───────────────────────────────────────────────────────

type UnitKey = 'm2' | 'ha' | 'alqueire' | 'tarefa';

interface UnitInfo {
  id: UnitKey;
  name: string;
  abbr: string;
  factor: number;
}

const UNITS: Record<UnitKey, UnitInfo> = {
  m2:       { id: 'm2',       name: 'Metro Quadrado',    abbr: 'm²',  factor: 1     },
  ha:       { id: 'ha',       name: 'Hectare',           abbr: 'ha',  factor: 10000 },
  alqueire: { id: 'alqueire', name: 'Alqueire Paulista', abbr: 'alq', factor: 24200 },
  tarefa:   { id: 'tarefa',   name: 'Tarefa',            abbr: 'tar', factor: 3025  },
};

// ─── History ─────────────────────────────────────────────────────────────────

interface HistoryEntry {
  id: string;
  areaM2: number;
  label: string;
  timestamp: number;
}

// ─── Shape types ─────────────────────────────────────────────────────────────

type ShapeKey = 'retangulo' | 'triangulo' | 'trapezio' | 'circulo' | 'poligono';

interface ShapeInfo {
  id: ShapeKey;
  name: string;
  fields: string[];
  labels: string[];
  description: string;
}

const SHAPES: Record<ShapeKey, ShapeInfo> = {
  retangulo: {
    id: 'retangulo', name: 'Retângulo / Quadrado',
    fields: ['base', 'altura'],
    labels: ['Largura (m)', 'Comprimento (m)'],
    description: 'Área = Largura × Comprimento',
  },
  triangulo: {
    id: 'triangulo', name: 'Triângulo',
    fields: ['base', 'altura'],
    labels: ['Base (m)', 'Altura (m)'],
    description: 'Área = (Base × Altura) ÷ 2',
  },
  trapezio: {
    id: 'trapezio', name: 'Trapézio',
    fields: ['base1', 'base2', 'altura'],
    labels: ['Base maior (m)', 'Base menor (m)', 'Altura (m)'],
    description: 'Área = (Base maior + Base menor) × Altura ÷ 2',
  },
  circulo: {
    id: 'circulo', name: 'Círculo / Elipse',
    fields: ['raio1', 'raio2'],
    labels: ['Raio ou semi-eixo A (m)', 'Raio ou semi-eixo B (m) — igual ao A para círculo'],
    description: 'Área = π × A × B  (para círculo: π × r²)',
  },
  poligono: {
    id: 'poligono', name: 'Polígono Irregular',
    fields: [],
    labels: [],
    description: 'Insira as coordenadas (X, Y) de cada vértice do terreno em metros. A fórmula de Gauss (Shoelace) calcula a área exata.',
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatNum = (n: number) =>
  n.toLocaleString('pt-BR', { maximumFractionDigits: 6 });

const parseField = (v: string): number | null => {
  if (!v.trim()) return null;
  const n = parseFloat(v.replace(',', '.'));
  return isNaN(n) ? null : n;
};

function convertFromM2(m2: number) {
  return {
    m2,
    ha:       m2 / UNITS.ha.factor,
    alqueire: m2 / UNITS.alqueire.factor,
    tarefa:   m2 / UNITS.tarefa.factor,
  } as Record<UnitKey, number>;
}

// Shoelace / Gauss formula for polygon area from (x,y) vertices
function shoelace(points: { x: number; y: number }[]): number {
  const n = points.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    sum += points[i].x * points[j].y;
    sum -= points[j].x * points[i].y;
  }
  return Math.abs(sum) / 2;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ResultCards({
  conversions,
  activeUnit,
}: {
  conversions: Record<UnitKey, number> | null;
  activeUnit?: UnitKey;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {Object.values(UNITS).map((unit) => {
        const isActive = unit.id === activeUnit;
        const value = conversions ? formatNum(conversions[unit.id]) : '—';
        return (
          <Card
            key={unit.id}
            className={`overflow-hidden transition-all ${
              isActive
                ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                : 'border-border/50 bg-card/50'
            }`}
            data-testid={`result-card-${unit.id}`}
          >
            <CardContent className="p-5 flex flex-col gap-1">
              <div className="flex items-center justify-between text-sm">
                <span className={`font-medium ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
                  {unit.name}
                </span>
                <span className="text-xs px-2 py-1 rounded-md bg-background text-muted-foreground font-mono">
                  {unit.abbr}
                </span>
              </div>
              <div
                className={`text-2xl font-mono truncate mt-1 ${isActive ? 'text-primary font-semibold' : 'text-foreground'}`}
                data-testid={`result-value-${unit.id}`}
              >
                {value}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function ReferencePanel() {
  return (
    <Card className="bg-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Info className="h-4 w-4 text-primary" />
          Referências
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        {[
          { label: '1 Hectare', value: '10.000 m²', sub: null },
          { label: '1 Alqueire', value: '24.200 m²', sub: 'Paulista' },
          { label: '1 Tarefa', value: '3.025 m²', sub: null },
        ].map(({ label, value, sub }) => (
          <div key={label} className="flex justify-between items-center pb-2 border-b border-border/50 last:border-0 last:pb-0">
            <div className="flex flex-col">
              <span className="font-medium text-foreground">{label}</span>
              {sub && <span className="text-[10px]">{sub}</span>}
            </div>
            <span className="font-mono">{value}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function HistoryPanel({
  history,
  onClear,
}: {
  history: HistoryEntry[];
  onClear: () => void;
}) {
  return (
    <Card className="bg-card">
      <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          Histórico
        </CardTitle>
        {history.length > 0 && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-destructive"
            onClick={onClear}
            title="Limpar histórico"
            data-testid="button-clear-history"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4 italic">
            Nenhum cálculo recente
          </p>
        ) : (
          <div className="space-y-4">
            {history.map((entry) => {
              const c = convertFromM2(entry.areaM2);
              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-1 text-sm border-l-2 border-primary/30 pl-3 py-1"
                  data-testid={`history-item-${entry.id}`}
                >
                  <div className="font-medium text-foreground text-xs text-muted-foreground">{entry.label}</div>
                  <div className="font-mono text-foreground">{formatNum(entry.areaM2)} m²</div>
                  <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3">
                    <span>{formatNum(c.ha)} ha</span>
                    <span>{formatNum(c.alqueire)} alq</span>
                    <span>{formatNum(c.tarefa)} tar</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Tab 1: Unit Converter ────────────────────────────────────────────────────

function UnitConverterTab({
  onAddHistory,
}: {
  onAddHistory: (entry: HistoryEntry) => void;
}) {
  const [inputValue, setInputValue] = useState('');
  const [fromUnit, setFromUnit] = useState<UnitKey>('ha');
  const [error, setError] = useState<string | null>(null);

  const parsedValue = useMemo(() => {
    if (!inputValue.trim()) return null;
    const n = parseFloat(inputValue.replace(',', '.'));
    return isNaN(n) ? null : n;
  }, [inputValue]);

  useEffect(() => {
    if (parsedValue !== null) {
      if (parsedValue < 0) setError('O valor não pode ser negativo.');
      else if (parsedValue === 0) setError('O valor deve ser maior que zero.');
      else setError(null);
    } else {
      setError(null);
    }
  }, [parsedValue]);

  useEffect(() => {
    if (parsedValue !== null && parsedValue > 0) {
      const timer = setTimeout(() => {
        const areaM2 = parsedValue * UNITS[fromUnit].factor;
        onAddHistory({
          id: crypto.randomUUID(),
          areaM2,
          label: `${formatNum(parsedValue)} ${UNITS[fromUnit].abbr} (conversão)`,
          timestamp: Date.now(),
        });
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [parsedValue, fromUnit, onAddHistory]);

  const conversions = useMemo(() => {
    if (parsedValue === null || parsedValue <= 0) return null;
    const m2 = parsedValue * UNITS[fromUnit].factor;
    return convertFromM2(m2);
  }, [parsedValue, fromUnit]);

  return (
    <div className="space-y-6">
      <Card className="border-primary/20 shadow-sm shadow-primary/5">
        <CardContent className="pt-6 space-y-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 space-y-2">
              <label className="text-sm font-medium text-foreground">Valor a converter</label>
              <Input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 15,5"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                className="text-xl py-6 font-mono bg-card"
                data-testid="input-value"
              />
            </div>
            <div className="sm:w-1/3 space-y-2">
              <label className="text-sm font-medium text-foreground">Unidade de origem</label>
              <Select value={fromUnit} onValueChange={(val: UnitKey) => setFromUnit(val)}>
                <SelectTrigger className="h-14 text-lg bg-card" data-testid="select-unit">
                  <SelectValue placeholder="Unidade" />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(UNITS).map((u) => (
                    <SelectItem key={u.id} value={u.id} data-testid={`unit-option-${u.id}`}>
                      {u.name} ({u.abbr})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {error && (
            <Alert variant="destructive" className="bg-destructive/10 text-destructive border-none">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription data-testid="error-message">{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end">
            <Button
              variant="outline"
              onClick={() => setInputValue('')}
              disabled={!inputValue}
              className="text-muted-foreground hover:text-foreground"
              data-testid="button-clear-converter"
            >
              Limpar
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h3 className="text-xl font-serif text-foreground flex items-center gap-2">
          <ArrowRightLeft className="h-5 w-5 text-primary" />
          Resultados Equivalentes
        </h3>
        <ResultCards conversions={conversions} activeUnit={fromUnit} />
      </div>
    </div>
  );
}

// ─── Tab 2: Shape Calculator ──────────────────────────────────────────────────

interface Point { x: string; y: string; }

function ShapeCalculatorTab({
  onAddHistory,
}: {
  onAddHistory: (entry: HistoryEntry) => void;
}) {
  const [shape, setShape] = useState<ShapeKey>('retangulo');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [points, setPoints] = useState<Point[]>([
    { x: '', y: '' },
    { x: '', y: '' },
    { x: '', y: '' },
  ]);
  const [calcResult, setCalcResult] = useState<Record<UnitKey, number> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setField = (key: string, val: string) =>
    setFields((prev) => ({ ...prev, [key]: val }));

  const addPoint = () => setPoints((p) => [...p, { x: '', y: '' }]);
  const removePoint = (i: number) =>
    setPoints((p) => p.length > 3 ? p.filter((_, idx) => idx !== i) : p);
  const setPoint = (i: number, axis: 'x' | 'y', val: string) =>
    setPoints((p) => p.map((pt, idx) => idx === i ? { ...pt, [axis]: val } : pt));

  const calculate = () => {
    setError(null);
    setCalcResult(null);

    let areaM2 = 0;
    let label = '';

    try {
      if (shape === 'retangulo') {
        const base = parseField(fields['base'] ?? '');
        const altura = parseField(fields['altura'] ?? '');
        if (!base || !altura) throw new Error('Preencha todos os campos.');
        if (base <= 0 || altura <= 0) throw new Error('Os valores devem ser positivos.');
        areaM2 = base * altura;
        label = `Retângulo ${formatNum(base)}×${formatNum(altura)} m`;

      } else if (shape === 'triangulo') {
        const base = parseField(fields['base'] ?? '');
        const altura = parseField(fields['altura'] ?? '');
        if (!base || !altura) throw new Error('Preencha todos os campos.');
        if (base <= 0 || altura <= 0) throw new Error('Os valores devem ser positivos.');
        areaM2 = (base * altura) / 2;
        label = `Triângulo b=${formatNum(base)} h=${formatNum(altura)} m`;

      } else if (shape === 'trapezio') {
        const b1 = parseField(fields['base1'] ?? '');
        const b2 = parseField(fields['base2'] ?? '');
        const h  = parseField(fields['altura'] ?? '');
        if (!b1 || !b2 || !h) throw new Error('Preencha todos os campos.');
        if (b1 <= 0 || b2 <= 0 || h <= 0) throw new Error('Os valores devem ser positivos.');
        areaM2 = ((b1 + b2) * h) / 2;
        label = `Trapézio (${formatNum(b1)}+${formatNum(b2)})×${formatNum(h)} m`;

      } else if (shape === 'circulo') {
        const a = parseField(fields['raio1'] ?? '');
        const b = parseField(fields['raio2'] ?? '');
        if (!a || !b) throw new Error('Preencha os dois raios/semi-eixos.');
        if (a <= 0 || b <= 0) throw new Error('Os valores devem ser positivos.');
        areaM2 = Math.PI * a * b;
        label = `Círculo/Elipse r₁=${formatNum(a)} r₂=${formatNum(b)} m`;

      } else if (shape === 'poligono') {
        const parsed = points.map((pt, i) => {
          const x = parseField(pt.x);
          const y = parseField(pt.y);
          if (x === null || y === null) throw new Error(`Ponto ${i + 1}: coordenadas inválidas.`);
          return { x, y };
        });
        if (parsed.length < 3) throw new Error('É necessário ao menos 3 pontos.');
        areaM2 = shoelace(parsed);
        if (areaM2 === 0) throw new Error('Os pontos são colineares — nenhuma área calculada.');
        label = `Polígono irregular (${parsed.length} vértices)`;
      }

      if (areaM2 <= 0) throw new Error('A área calculada deve ser positiva.');

      const result = convertFromM2(areaM2);
      setCalcResult(result);
      onAddHistory({
        id: crypto.randomUUID(),
        areaM2,
        label,
        timestamp: Date.now(),
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erro no cálculo.');
    }
  };

  const resetCalc = () => {
    setFields({});
    setPoints([{ x: '', y: '' }, { x: '', y: '' }, { x: '', y: '' }]);
    setCalcResult(null);
    setError(null);
  };

  const currentShape = SHAPES[shape];

  return (
    <div className="space-y-6">
      <Card className="border-primary/20 shadow-sm shadow-primary/5">
        <CardContent className="pt-6 space-y-6">

          {/* Shape selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Formato do terreno</label>
            <Select
              value={shape}
              onValueChange={(v: ShapeKey) => { setShape(v); setFields({}); setCalcResult(null); setError(null); }}
            >
              <SelectTrigger className="h-12 bg-card" data-testid="select-shape">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(SHAPES).map((s) => (
                  <SelectItem key={s.id} value={s.id} data-testid={`shape-option-${s.id}`}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{currentShape.description}</p>
          </div>

          {/* Regular shape fields */}
          {shape !== 'poligono' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {currentShape.fields.map((fieldKey, idx) => (
                <div key={fieldKey} className="space-y-2">
                  <label className="text-sm font-medium text-foreground">
                    {currentShape.labels[idx]}
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={fields[fieldKey] ?? ''}
                    onChange={(e) => setField(fieldKey, e.target.value)}
                    className="font-mono bg-card"
                    data-testid={`input-shape-${fieldKey}`}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Polygon point inputs */}
          {shape === 'poligono' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">
                  Vértices do terreno ({points.length} pontos)
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addPoint}
                  className="gap-1 text-xs"
                  data-testid="button-add-point"
                >
                  <Plus className="h-3 w-3" /> Adicionar ponto
                </Button>
              </div>

              <div className="grid grid-cols-[auto_1fr_1fr_auto] gap-x-3 gap-y-2 items-center">
                <span className="text-xs text-muted-foreground font-medium">#</span>
                <span className="text-xs text-muted-foreground font-medium">X — Leste/Oeste (m)</span>
                <span className="text-xs text-muted-foreground font-medium">Y — Norte/Sul (m)</span>
                <span />

                {points.map((pt, i) => (
                  <>
                    <span key={`lbl-${i}`} className="text-xs text-muted-foreground font-mono text-right pr-1">{i + 1}</span>
                    <Input
                      key={`x-${i}`}
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={pt.x}
                      onChange={(e) => setPoint(i, 'x', e.target.value)}
                      className="font-mono bg-card h-9 text-sm"
                      data-testid={`input-point-${i}-x`}
                    />
                    <Input
                      key={`y-${i}`}
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={pt.y}
                      onChange={(e) => setPoint(i, 'y', e.target.value)}
                      className="font-mono bg-card h-9 text-sm"
                      data-testid={`input-point-${i}-y`}
                    />
                    <Button
                      key={`rm-${i}`}
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => removePoint(i)}
                      disabled={points.length <= 3}
                      data-testid={`button-remove-point-${i}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </>
                ))}
              </div>

              <p className="text-xs text-muted-foreground bg-muted/40 rounded-md p-3 leading-relaxed">
                Dica: Use coordenadas relativas — marque um canto como (0, 0) e meça as distâncias até cada vértice em metros. Percorra os pontos em ordem (sentido horário ou anti-horário).
              </p>
            </div>
          )}

          {error && (
            <Alert variant="destructive" className="bg-destructive/10 text-destructive border-none">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription data-testid="error-shape-message">{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-between gap-3">
            <Button
              variant="outline"
              onClick={resetCalc}
              className="text-muted-foreground"
              data-testid="button-clear-shape"
            >
              Limpar
            </Button>
            <Button
              onClick={calculate}
              className="bg-primary text-primary-foreground hover:bg-primary/90 px-8"
              data-testid="button-calculate"
            >
              Calcular Área
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {calcResult && (
        <div className="space-y-4">
          <h3 className="text-xl font-serif text-foreground flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-primary" />
            Área Calculada
          </h3>
          <ResultCards conversions={calcResult} activeUnit="m2" />
        </div>
      )}

      {!calcResult && (
        <div className="space-y-4">
          <h3 className="text-xl font-serif text-foreground flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-primary" />
            Área Calculada
          </h3>
          <ResultCards conversions={null} />
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AreaConverter() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('area-converter-history-v2');
      if (saved) setHistory(JSON.parse(saved));
    } catch {}
  }, []);

  const addHistory = useCallback((entry: HistoryEntry) => {
    setHistory((prev) => {
      const filtered = prev.filter(
        (e) => !(Math.abs(e.areaM2 - entry.areaM2) < 0.001 && e.label === entry.label)
      );
      const next = [entry, ...filtered].slice(0, 5);
      try { localStorage.setItem('area-converter-history-v2', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try { localStorage.removeItem('area-converter-history-v2'); } catch {}
  }, []);

  return (
    <div className="min-h-[100dvh] w-full bg-background flex flex-col items-center py-12 px-4 sm:px-6">
      <div className="w-full max-w-4xl space-y-8">

        {/* Header */}
        <div className="text-center space-y-3">
          <div className="flex items-center justify-center gap-3 text-primary mb-2">
            <Sprout className="h-10 w-10" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-serif text-foreground tracking-tight">
            Conversor de Área
          </h1>
          <p className="text-muted-foreground text-lg">
            Medições agrícolas precisas para o campo brasileiro
          </p>
          <p className="text-sm text-muted-foreground/60 tracking-wide">
            por Amilton Melo
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">

          {/* Main content with tabs */}
          <div className="md:col-span-8">
            <Tabs defaultValue="converter" className="space-y-6">
              <TabsList className="w-full grid grid-cols-2 h-12">
                <TabsTrigger value="converter" className="gap-2 text-sm" data-testid="tab-converter">
                  <ArrowRightLeft className="h-4 w-4" />
                  Converter Unidades
                </TabsTrigger>
                <TabsTrigger value="calcular" className="gap-2 text-sm" data-testid="tab-calcular">
                  <Ruler className="h-4 w-4" />
                  Calcular por Medidas
                </TabsTrigger>
              </TabsList>

              <TabsContent value="converter" className="mt-0">
                <UnitConverterTab onAddHistory={addHistory} />
              </TabsContent>

              <TabsContent value="calcular" className="mt-0">
                <ShapeCalculatorTab onAddHistory={addHistory} />
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <div className="md:col-span-4 space-y-6">
            <ReferencePanel />
            <HistoryPanel history={history} onClear={clearHistory} />
          </div>

        </div>
      </div>
    </div>
  );
}
