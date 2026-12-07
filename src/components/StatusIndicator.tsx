import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  XCircle,
} from 'lucide-react';
import { ContractStatus, MeterStatus, ReadingStatus, UnitStatus } from '../types/domain';

export function ReadingStatusText({ status }: { status: ReadingStatus }) {
  switch (status) {
    case 'aprovada':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Leitura aprovada
        </span>
      );
    case 'aguardando_validacao':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <Eye className="w-3.5 h-3.5 shrink-0" />
          Aguardando validação
        </span>
      );
    case 'realizada':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
          <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
          Leitura realizada
        </span>
      );
    case 'inconsistencia':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Inconsistência
        </span>
      );
    case 'pendente':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Pendente
        </span>
      );
  }
}

export function ContractStatusText({ status }: { status: ContractStatus }) {
  switch (status) {
    case 'ativo':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Contrato ativo
        </span>
      );
    case 'implantacao':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Em implantação
        </span>
      );
    case 'suspenso':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Suspenso
        </span>
      );
    case 'encerrado':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Encerrado
        </span>
      );
  }
}

export function MeterStatusText({ status }: { status: MeterStatus }) {
  switch (status) {
    case 'ativo':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Ativo
        </span>
      );
    case 'manutencao':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Manutenção
        </span>
      );
    case 'substituido':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Substituído
        </span>
      );
    case 'inativo':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Inativo
        </span>
      );
  }
}

export function UnitStatusText({ status }: { status: UnitStatus }) {
  switch (status) {
    case 'ocupado':
      return <span className="text-xs font-medium text-emerald-700">Ocupado</span>;
    case 'vago':
      return <span className="text-xs font-medium text-slate-500">Vago</span>;
    case 'inadimplente':
      return <span className="text-xs font-medium text-amber-700">Inadimplente</span>;
    case 'reforma':
      return <span className="text-xs font-medium text-blue-700">Em reforma</span>;
  }
}
