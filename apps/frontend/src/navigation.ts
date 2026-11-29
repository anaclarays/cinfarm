import { Agenda } from './pages/Agenda'
import { Consultas } from './pages/Consultas'
import { Medicamentos } from './pages/Medicamentos'
import { Estabelecimentos } from './pages/Estabelecimentos'
import { RealizarAgendamento } from './pages/RealizarAgendamento'
import { Pessoas } from './pages/Pessoas'
import { VisaoGeral } from './pages/VisaoGeral'

export const pages = {
  'visao-geral': {
    title: 'Visão Geral',
    description: 'Acompanhe em números todas as entidades cadastradas',
    customHeader: false,
    Component: VisaoGeral,
  },
  agenda: {
    title: 'Agenda',
    description: 'Acompanhe os próximos agendamentos de consultas.',
    customHeader: false,
    Component: Agenda,
  },
  'realizar-agendamento': {
    title: 'Realizar Agendamento',
    description:
      'Cadastre um novo agendamento com suas medições clínicas e tipos de parâmetro.',
    customHeader: false,
    Component: RealizarAgendamento,
  },
  consultas: {
    title: 'Consultas',
    description: 'Registre e acompanhe os atendimentos clínicos realizados.',
    customHeader: false,
    Component: Consultas,
  },
  pessoas: {
    title: 'Pessoas',
    description: 'Consulte as pessoas cadastradas e adicione novas no sistema.',
    customHeader: false,
    Component: Pessoas,
  },
  medicamentos: {
    title: 'Controle de Medicamentos',
    description: 'Consulte os medicamentos cadastrados',
    customHeader: false,
    Component: Medicamentos,
  },
  estabelecimentos: {
    title: 'Estabelecimentos',
    description: 'Cadastre, consulte e atualize os estabelecimentos de saúde.',
    customHeader: true,
    Component: Estabelecimentos,
  },
}

export type Page = keyof typeof pages

export function getPage(): Page {
  const slug = window.location.hash.slice(1)
  const page = (pages as Record<string, { Component?: unknown }>)[slug]
  return page?.Component ? (slug as Page) : 'visao-geral'
}