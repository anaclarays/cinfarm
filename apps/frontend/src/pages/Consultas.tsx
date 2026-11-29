import { AlertCircle, CheckCircle2, Filter, Stethoscope } from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import {
  ConsultaApiError,
  type ApiFieldErrors,
  type CriarConsultaPayload,
  criarConsulta,
} from '../api/consulta'
import type { Estabelecimento } from '../api/estabelecimento'
import { buscarLista, type Pessoa } from '../api/listas'
import { Lista } from '../components/Lista'

type FormState = {
  estabelecimento_id: string
  responsavel_atendimento_id: string
  supervisor_cpf: string
}

const CPF_REGEX = /^[0-9]{11}$/

function criarEstadoInicial(): FormState {
  return {
    estabelecimento_id: '',
    responsavel_atendimento_id: '',
    supervisor_cpf: '',
  }
}

function extrairIdResponsavel(pessoa: Pessoa): number | undefined {
  return (
    pessoa.responsavel_atendimento_id ??
    pessoa.profissional_saude?.responsavel_atendimento_id ??
    pessoa.estagiario?.responsavel_atendimento_id
  )
}

function extrairErrosApi(errors: ApiFieldErrors): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(errors)) {
    if (Array.isArray(value)) {
      const messages = value.filter((item): item is string => typeof item === 'string')
      if (messages.length > 0) result[key] = messages.join(' ')
    }
  }
  return result
}

export function Consultas() {
  const [form, setForm] = useState<FormState>(criarEstadoInicial)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [revisao, setRevisao] = useState(0)
  const [filtroEstabelecimento, setFiltroEstabelecimento] = useState('')

  const [estabelecimentos, setEstabelecimentos] = useState<Estabelecimento[]>([])
  const [pessoas, setPessoas] = useState<Pessoa[]>([])

  useEffect(() => {
    const controller = new AbortController()
    Promise.allSettled([
      buscarLista('estabelecimento', 'estabelecimentos', controller.signal),
      buscarLista('pessoa', 'All people', controller.signal),
    ]).then(([estabRes, pessoasRes]) => {
      if (controller.signal.aborted) return
      if (estabRes.status === 'fulfilled') setEstabelecimentos(estabRes.value)
      if (pessoasRes.status === 'fulfilled') setPessoas(pessoasRes.value)
    })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!sucesso) return
    const timer = window.setTimeout(() => setSucesso(null), 4000)
    return () => window.clearTimeout(timer)
  }, [sucesso])

  const profissionais = useMemo(
    () => pessoas.filter((p) => p.perfil === 'profissional_saude'),
    [pessoas],
  )

  const responsaveisComId = useMemo(
    () =>
      pessoas
        .filter((p) => p.perfil === 'profissional_saude' || p.perfil === 'estagiario')
        .map((p) => ({ pessoa: p, id: extrairIdResponsavel(p) }))
        .filter((item): item is { pessoa: Pessoa; id: number } => typeof item.id === 'number'),
    [pessoas],
  )

  const responsavelSelecionado = useMemo(() => {
    const idNum = Number(form.responsavel_atendimento_id)
    if (!idNum) return undefined
    return responsaveisComId.find((item) => item.id === idNum)?.pessoa
  }, [form.responsavel_atendimento_id, responsaveisComId])

  const estabelecimentosMap = useMemo(() => {
    const map = new Map<number, string>()
    estabelecimentos.forEach((e) => map.set(e.estabelecimento_id, e.nome))
    return map
  }, [estabelecimentos])

  const pessoasPorCpf = useMemo(() => {
    const map = new Map<string, string>()
    pessoas.forEach((p) => map.set(p.cpf, p.name))
    return map
  }, [pessoas])

  const responsaveisPorId = useMemo(() => {
    const map = new Map<number, string>()
    responsaveisComId.forEach(({ pessoa, id }) => {
      const tag = pessoa.perfil === 'estagiario' ? 'Estagiário(a)' : 'Profissional'
      map.set(id, `${pessoa.name} (${tag})`)
    })
    return map
  }, [responsaveisComId])

  function atualizarCampo<K extends keyof FormState>(campo: K, valor: FormState[K]) {
    setForm((atual) => ({ ...atual, [campo]: valor }))
    setFieldErrors((atual) => {
      if (!atual[campo]) return atual
      const proximo = { ...atual }
      delete proximo[campo]
      return proximo
    })
  }

  function validarFormulario(): Record<string, string> {
    const erros: Record<string, string> = {}

    const estabId = Number(form.estabelecimento_id)
    if (!Number.isInteger(estabId) || estabId < 1) {
      erros.estabelecimento_id = 'Selecione ou informe um estabelecimento válido.'
    }

    const respId = Number(form.responsavel_atendimento_id)
    if (!Number.isInteger(respId) || respId < 1) {
      erros.responsavel_atendimento_id =
        'Informe um identificador válido para o responsável pelo atendimento.'
    }

    const supCpf = form.supervisor_cpf.trim()
    if (responsavelSelecionado?.perfil === 'estagiario' && !supCpf) {
      erros.supervisor_cpf =
        'Atendimento realizado por estagiário exige um profissional supervisor.'
    } else if (
      responsavelSelecionado?.perfil === 'profissional_saude' &&
      supCpf.length > 0
    ) {
      erros.supervisor_cpf =
        'Supervisor só deve ser informado quando o responsável for estagiário.'
    } else if (supCpf.length > 0 && !CPF_REGEX.test(supCpf)) {
      erros.supervisor_cpf = 'Informe o CPF do supervisor com 11 dígitos.'
    }

    return erros
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    setSucesso(null)
    setErroGeral(null)

    const errosLocais = validarFormulario()
    if (Object.keys(errosLocais).length > 0) {
      setFieldErrors(errosLocais)
      setErroGeral('Corrija os campos destacados antes de registrar a consulta.')
      return
    }

    const supCpf = form.supervisor_cpf.trim()
    const payload: CriarConsultaPayload = {
      estabelecimento_id: Number(form.estabelecimento_id),
      responsavel_atendimento_id: Number(form.responsavel_atendimento_id),
      ...(supCpf ? { supervisor_cpf: supCpf } : {}),
    }

    setSubmitting(true)
    setFieldErrors({})

    try {
      const criada = await criarConsulta(payload)
      setForm(criarEstadoInicial())
      setRevisao((r) => r + 1)
      setSucesso(`Consulta #${criada.consulta_id} registrada com sucesso.`)
    } catch (error) {
      if (error instanceof ConsultaApiError) {
        setErroGeral(error.message)
        if (error.errors) {
          setFieldErrors(extrairErrosApi(error.errors))
        }
      } else {
        setErroGeral('Não foi possível conectar ao servidor.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const queryLista = filtroEstabelecimento
    ? `estabelecimento_id=${encodeURIComponent(filtroEstabelecimento)}`
    : ''

  return (
    <div className="form-stack">
      {sucesso && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{sucesso}</span>
        </div>
      )}

      {erroGeral && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{erroGeral}</span>
        </div>
      )}

      <section className="list-card" aria-labelledby="nova-consulta-title">
        <div className="list-header">
          <h2 id="nova-consulta-title">Registrar nova consulta</h2>
        </div>

        <form className="form-body form-stack" onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="estabelecimento_id">Estabelecimento *</label>
              {estabelecimentos.length > 0 ? (
                <select
                  id="estabelecimento_id"
                  name="estabelecimento_id"
                  value={form.estabelecimento_id}
                  disabled={submitting}
                  onChange={(e) =>
                    atualizarCampo('estabelecimento_id', e.target.value)
                  }
                  aria-invalid={Boolean(fieldErrors.estabelecimento_id)}
                >
                  <option value="">Selecione um estabelecimento...</option>
                  {estabelecimentos.map((estab) => (
                    <option
                      key={estab.estabelecimento_id}
                      value={estab.estabelecimento_id}
                    >
                      #{estab.estabelecimento_id} — {estab.nome}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="estabelecimento_id"
                  name="estabelecimento_id"
                  type="number"
                  min={1}
                  placeholder="ID do estabelecimento"
                  value={form.estabelecimento_id}
                  disabled={submitting}
                  onChange={(e) =>
                    atualizarCampo('estabelecimento_id', e.target.value)
                  }
                  aria-invalid={Boolean(fieldErrors.estabelecimento_id)}
                />
              )}
              {fieldErrors.estabelecimento_id && (
                <span className="field-error" role="alert">
                  {fieldErrors.estabelecimento_id}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="responsavel_atendimento_id">
                Responsável pelo atendimento *
              </label>
              {responsaveisComId.length > 0 ? (
                <select
                  id="responsavel_atendimento_id"
                  name="responsavel_atendimento_id"
                  value={form.responsavel_atendimento_id}
                  disabled={submitting}
                  onChange={(e) => {
                    const novoValor = e.target.value
                    atualizarCampo('responsavel_atendimento_id', novoValor)
                    const encontrado = responsaveisComId.find(
                      (item) => String(item.id) === novoValor,
                    )
                    if (encontrado?.pessoa.perfil === 'profissional_saude') {
                      atualizarCampo('supervisor_cpf', '')
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.responsavel_atendimento_id)}
                >
                  <option value="">Selecione o profissional ou estagiário...</option>
                  {responsaveisComId.map(({ pessoa, id }) => (
                    <option key={id} value={id}>
                      #{id} — {pessoa.name} (
                      {pessoa.perfil === 'estagiario'
                        ? 'Estagiário'
                        : 'Profissional'}
                      )
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="responsavel_atendimento_id"
                  name="responsavel_atendimento_id"
                  type="number"
                  min={1}
                  placeholder="ID do responsável pelo atendimento"
                  value={form.responsavel_atendimento_id}
                  disabled={submitting}
                  onChange={(e) =>
                    atualizarCampo('responsavel_atendimento_id', e.target.value)
                  }
                  aria-invalid={Boolean(fieldErrors.responsavel_atendimento_id)}
                />
              )}
              {fieldErrors.responsavel_atendimento_id && (
                <span className="field-error" role="alert">
                  {fieldErrors.responsavel_atendimento_id}
                </span>
              )}
            </div>

            {responsavelSelecionado?.perfil !== 'profissional_saude' && (
              <div className="field field-full">
                <label htmlFor="supervisor_cpf">
                  Profissional supervisor{' '}
                  {responsavelSelecionado?.perfil === 'estagiario'
                    ? '*'
                    : '(obrigatório se o responsável for estagiário)'}
                </label>
                {profissionais.length > 0 ? (
                  <select
                    id="supervisor_cpf"
                    name="supervisor_cpf"
                    value={form.supervisor_cpf}
                    disabled={submitting}
                    onChange={(e) =>
                      atualizarCampo('supervisor_cpf', e.target.value)
                    }
                    aria-invalid={Boolean(fieldErrors.supervisor_cpf)}
                  >
                    <option value="">
                      {responsavelSelecionado?.perfil === 'estagiario'
                        ? 'Selecione o profissional supervisor...'
                        : 'Nenhum (apenas para estagiários)'}
                    </option>
                    {profissionais.map((prof) => (
                      <option key={prof.cpf} value={prof.cpf}>
                        {prof.name} (CPF: {prof.cpf})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="supervisor_cpf"
                    name="supervisor_cpf"
                    type="text"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="CPF do supervisor (11 dígitos)"
                    value={form.supervisor_cpf}
                    disabled={submitting}
                    onChange={(e) =>
                      atualizarCampo('supervisor_cpf', e.target.value)
                    }
                    aria-invalid={Boolean(fieldErrors.supervisor_cpf)}
                  />
                )}
                {fieldErrors.supervisor_cpf && (
                  <span className="field-error" role="alert">
                    {fieldErrors.supervisor_cpf}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={submitting}>
              <Stethoscope size={16} aria-hidden="true" />
              {submitting ? 'Registrando consulta...' : 'Registrar Consulta'}
            </button>
          </div>
        </form>
      </section>

      {estabelecimentos.length > 0 && (
        <section className="list-card" aria-label="Filtro de consultas">
          <div className="form-body form-grid">
            <div className="field">
              <label htmlFor="filtro_estabelecimento">
                <Filter size={14} aria-hidden="true" /> Filtrar por estabelecimento
              </label>
              <select
                id="filtro_estabelecimento"
                value={filtroEstabelecimento}
                onChange={(e) => setFiltroEstabelecimento(e.target.value)}
              >
                <option value="">Todos os estabelecimentos</option>
                {estabelecimentos.map((estab) => (
                  <option
                    key={estab.estabelecimento_id}
                    value={estab.estabelecimento_id}
                  >
                    {estab.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
      )}

      <Lista
        key={`${revisao}-${filtroEstabelecimento}`}
        resource="consulta"
        responseKey="consultas"
        title="Consultas realizadas"
        emptyMessage="Nenhuma consulta registrada."
        query={queryLista}
        rowKey={(row) => row.consulta_id}
        columns={[
          {
            title: 'ID',
            render: (row) => `#${row.consulta_id}`,
          },
          {
            title: 'Estabelecimento',
            render: (row) =>
              estabelecimentosMap.get(row.estabelecimento_id) ??
              `Estabelecimento #${row.estabelecimento_id}`,
          },
          {
            title: 'Responsável pelo atendimento',
            render: (row) =>
              responsaveisPorId.get(row.responsavel_atendimento_id) ??
              `Responsável #${row.responsavel_atendimento_id}`,
          },
          {
            title: 'Supervisor',
            render: (row) => {
              if (!row.supervisor_cpf) return '—'
              const nome = pessoasPorCpf.get(row.supervisor_cpf)
              return nome ? `${nome} (${row.supervisor_cpf})` : row.supervisor_cpf
            },
          },
        ]}
      />
    </div>
  )
}