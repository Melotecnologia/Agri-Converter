import { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { AlertCircle, History, Trash2, ArrowRightLeft, Info, Sprout } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

type UnitKey = 'm2' | 'ha' | 'alqueire' | 'tarefa';

interface UnitInfo {
  id: UnitKey;
  name: string;
  abbr: string;
  factor: number;
}

const UNITS: Record<UnitKey, UnitInfo> = {
  m2: { id: 'm2', name: 'Metro Quadrado', abbr: 'm²', factor: 1 },
  ha: { id: 'ha', name: 'Hectare', abbr: 'ha', factor: 10000 },
  alqueire: { id: 'alqueire', name: 'Alqueire Paulista', abbr: 'alq', factor: 24200 },
  tarefa: { id: 'tarefa', name: 'Tarefa', abbr: 'tar', factor: 3025 }
};

interface HistoryEntry {
  id: string;
  inputValue: number;
  fromUnit: UnitKey;
  timestamp: number;
}

export default function AreaConverter() {
  const [inputValue, setInputValue] = useState<string>('');
  const [fromUnit, setFromUnit] = useState<UnitKey>('ha');
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Load history from local storage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('area-converter-history');
      if (saved) {
        setHistory(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load history', e);
    }
  }, []);

  // Save history to local storage
  const saveHistory = useCallback((newHistory: HistoryEntry[]) => {
    setHistory(newHistory);
    try {
      localStorage.setItem('area-converter-history', JSON.stringify(newHistory));
    } catch (e) {
      console.error('Failed to save history', e);
    }
  }, []);

  // Parse input to number
  const parsedValue = useMemo(() => {
    if (!inputValue.trim()) return null;
    const normalized = inputValue.replace(',', '.');
    const num = parseFloat(normalized);
    return isNaN(num) ? null : num;
  }, [inputValue]);

  // Validation
  useEffect(() => {
    if (parsedValue !== null) {
      if (parsedValue < 0) {
        setError("O valor não pode ser negativo.");
      } else if (parsedValue === 0) {
        setError("O valor deve ser maior que zero.");
      } else {
        setError(null);
      }
    } else {
      setError(null);
    }
  }, [parsedValue]);

  // Add to history when user stops typing for 1.5 seconds
  useEffect(() => {
    if (parsedValue !== null && parsedValue > 0) {
      const timer = setTimeout(() => {
        setHistory(prev => {
          // Don't add if it's the exact same as the most recent entry
          if (prev.length > 0 && prev[0].inputValue === parsedValue && prev[0].fromUnit === fromUnit) {
            return prev;
          }
          const newEntry: HistoryEntry = {
            id: crypto.randomUUID(),
            inputValue: parsedValue,
            fromUnit,
            timestamp: Date.now()
          };
          const newHistory = [newEntry, ...prev].slice(0, 5); // Keep last 5
          localStorage.setItem('area-converter-history', JSON.stringify(newHistory));
          return newHistory;
        });
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [parsedValue, fromUnit]);

  const clearInput = () => {
    setInputValue('');
    setError(null);
  };

  const clearHistory = () => {
    saveHistory([]);
  };

  const formatNumber = (num: number) => {
    return num.toLocaleString('pt-BR', { maximumFractionDigits: 6 });
  };

  // Conversions
  const conversions = useMemo(() => {
    if (parsedValue === null || parsedValue <= 0) return null;
    
    const baseM2 = parsedValue * UNITS[fromUnit].factor;
    
    return {
      m2: baseM2 / UNITS.m2.factor,
      ha: baseM2 / UNITS.ha.factor,
      alqueire: baseM2 / UNITS.alqueire.factor,
      tarefa: baseM2 / UNITS.tarefa.factor,
    };
  }, [parsedValue, fromUnit]);

  return (
    <div className="min-h-[100dvh] w-full bg-background flex flex-col items-center py-12 px-4 sm:px-6">
      <div className="w-full max-w-3xl space-y-8">
        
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
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          
          {/* Main Converter */}
          <div className="md:col-span-8 space-y-6">
            <Card className="border-primary/20 shadow-sm shadow-primary/5">
              <CardContent className="pt-6 space-y-6">
                
                {/* Input Section */}
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1 space-y-2">
                    <label className="text-sm font-medium text-foreground">
                      Valor a converter
                    </label>
                    <Input 
                      type="text" 
                      inputMode="decimal"
                      placeholder="Ex: 15.5" 
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      className="text-xl py-6 font-mono bg-card"
                      data-testid="input-value"
                    />
                  </div>
                  <div className="sm:w-1/3 space-y-2">
                    <label className="text-sm font-medium text-foreground">
                      Unidade de origem
                    </label>
                    <Select value={fromUnit} onValueChange={(val: UnitKey) => setFromUnit(val)}>
                      <SelectTrigger className="h-14 text-lg bg-card" data-testid="select-unit">
                        <SelectValue placeholder="Unidade" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(UNITS).map(u => (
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
                    <AlertDescription data-testid="error-message">
                      {error}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex justify-end">
                  <Button 
                    variant="outline" 
                    onClick={clearInput}
                    disabled={!inputValue}
                    className="text-muted-foreground hover:text-foreground"
                    data-testid="button-clear"
                  >
                    Limpar
                  </Button>
                </div>

              </CardContent>
            </Card>

            {/* Results Section */}
            <div className="space-y-4">
              <h3 className="text-xl font-serif text-foreground flex items-center gap-2">
                <ArrowRightLeft className="h-5 w-5 text-primary" />
                Resultados Equivalentes
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Object.values(UNITS).map(unit => {
                  const isSource = unit.id === fromUnit;
                  const value = conversions ? formatNumber(conversions[unit.id]) : '-';
                  
                  return (
                    <Card 
                      key={unit.id} 
                      className={`overflow-hidden transition-all ${
                        isSource 
                          ? 'border-primary bg-primary/5 ring-1 ring-primary/20' 
                          : 'border-border/50 bg-card/50'
                      }`}
                      data-testid={`result-card-${unit.id}`}
                    >
                      <CardContent className="p-5 flex flex-col gap-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className={`font-medium ${isSource ? 'text-primary' : 'text-muted-foreground'}`}>
                            {unit.name}
                          </span>
                          <span className="text-xs px-2 py-1 rounded-md bg-background text-muted-foreground font-mono">
                            {unit.abbr}
                          </span>
                        </div>
                        <div 
                          className={`text-2xl font-mono truncate mt-1 ${isSource ? 'text-primary font-semibold' : 'text-foreground'}`}
                          data-testid={`result-value-${unit.id}`}
                        >
                          {value}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sidebar: References & History */}
          <div className="md:col-span-4 space-y-6">
            
            {/* Conversion Reference */}
            <Card className="bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Info className="h-4 w-4 text-primary" />
                  Referências
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <div className="flex justify-between items-center pb-2 border-b border-border/50">
                  <span className="font-medium text-foreground">1 Hectare</span>
                  <span className="font-mono">10.000 m²</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-border/50">
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground">1 Alqueire</span>
                    <span className="text-[10px] text-muted-foreground">(Paulista)</span>
                  </div>
                  <span className="font-mono">24.200 m²</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-medium text-foreground">1 Tarefa</span>
                  <span className="font-mono">3.025 m²</span>
                </div>
              </CardContent>
            </Card>

            {/* History */}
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
                    onClick={clearHistory}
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
                      const baseM2 = entry.inputValue * UNITS[entry.fromUnit].factor;
                      const haValue = formatNumber(baseM2 / UNITS.ha.factor);
                      const alqValue = formatNumber(baseM2 / UNITS.alqueire.factor);
                      
                      return (
                        <div 
                          key={entry.id} 
                          className="flex flex-col gap-1 text-sm border-l-2 border-primary/30 pl-3 py-1"
                          data-testid={`history-item-${entry.id}`}
                        >
                          <div className="font-medium text-foreground font-mono">
                            {formatNumber(entry.inputValue)} {UNITS[entry.fromUnit].abbr}
                          </div>
                          <div className="text-xs text-muted-foreground flex gap-3">
                            <span>{haValue} ha</span>
                            <span>{alqValue} alq</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

          </div>
        </div>

      </div>
    </div>
  );
}
