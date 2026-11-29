<template>
  <div class="campo" :class="[`campo--${campo.estado}`, { 'campo--banco': origem === 'banco' }]">
    <div class="campo__rotulo">
      <label :for="id">{{ campo.rotulo }}</label>
      <span class="campo__icone" :title="descricaoEstado">
        <component :is="icone" :size="14" />
        <template v-if="origem === 'sugerido'">Sugestão da IA</template>
      </span>
    </div>

    <div class="campo__controle">
      <select v-if="opcoes" :id="id" :value="campo.valor ?? ''" @change="aoAlterar"
        @focus="$emit('foco', campo.pagina)">
        <option value="">—</option>
        <option v-for="opcao in opcoes" :key="opcao.valor" :value="opcao.valor">
          {{ opcao.rotulo }}
        </option>
      </select>
      <CampoData v-else-if="tipo === 'date'" :id="id" :model-value="campo.valor ?? ''"
        @update:model-value="$emit('atualizar', $event)" @focus="$emit('foco', campo.pagina)" />

      <CampoColaborador v-else-if="tipo === 'colaborador'" :model-value="campo.valor"
        @update:model-value="$emit('atualizar', $event)" @focusin="$emit('foco', campo.pagina)" />

      <CampoCidade v-else-if="tipo === 'cidade'" :model-value="campo.valor"
        @update:model-value="$emit('atualizar', $event)" @focusin="$emit('foco', campo.pagina)" />

      <input v-else :id="id" :type="tipo" :value="campo.valor ?? ''"
        :placeholder="campo.estado === 'nao_consta' ? 'Não consta no original' : ''" @change="aoAlterar"
        @focus="$emit('foco', campo.pagina)" />
      <button v-if="podeConfirmar" type="button" class="campo__botao campo__botao--confirmar"
        title="Confirmar conforme o original" @click="$emit('confirmar')">
        <Check :size="14" />
      </button>
      <button v-if="campo.estado === 'conferido'" type="button" class="campo__botao" title="Desfazer conferência"
        @click="$emit('desfazer-conferencia')">
        <Undo2 :size="14" />
      </button>
      <button v-if="campo.estado === 'vazio'" type="button" class="campo__botao"
        title="Marcar como não consta no original" @click="$emit('nao-consta')">
        <Minus :size="14" />
      </button>
      <button v-if="campo.estado === 'nao_consta'" type="button" class="campo__botao"
        title="Desfazer “não consta no original”" @click="$emit('desfazer-nao-consta')">
        <Undo2 :size="14" />
      </button>
    </div>

    <p class="campo__nota">{{ nota }}</p>

    <div v-if="origem === 'editado' && (valorBanco || campo.original)" class="campo__origem">
      {{ valorBanco ? 'Cadastro' : 'IA leu' }}: <b>{{ exibir(valorBanco ?? campo.original?.valor) }}</b>
      <button type="button" @click="valorBanco ? $emit('atualizar', valorBanco) : $emit('desfazer-edicao')">
        Desfazer
      </button>
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, PropType } from 'vue'
import { Check, Database, Minus, Undo2 } from '@lucide/vue'
import { formatarData } from '@/utils/formatacao'
import { CampoRevisavel } from '@/domain/revisao'
import CampoData from '@/components/CampoData.vue'
import { estadoCampo } from './estadosCampo'
import CampoColaborador from '@/components/revisao/CampoColaborador.vue'
import CampoCidade from '@/components/revisao/CampoCidade.vue'

export interface OpcaoCampo {
  valor: string
  rotulo: string
}

let contador = 0

export default defineComponent({
  name: 'CampoRevisao',
  components: { Check, Minus, Undo2, CampoData, CampoColaborador, CampoCidade },
  props: {
    campo: { type: Object as PropType<CampoRevisavel>, required: true },
    tipo: { type: String, default: 'text' },
    opcoes: { type: Array as PropType<OpcaoCampo[]>, default: undefined },
    // Valor no cadastro do paciente vinculado: igual ao do campo = origem "cadastro" (fundo amarelo)
    valorBanco: { type: String, default: undefined }
  },
  emits: ['atualizar', 'confirmar', 'desfazer-conferencia', 'nao-consta', 'desfazer-nao-consta', 'desfazer-edicao', 'foco'],
  setup(props, { emit }) {
    const id = `campo-${++contador}`

    const origem = computed(() =>
      props.valorBanco && props.campo.valor === props.valorBanco ? 'banco' : props.campo.estado
    )
    const icone = computed(() => origem.value === 'banco' ? Database : estadoCampo(props.campo.estado).icone)
    const descricaoEstado = computed(() =>
      origem.value === 'banco' ? 'Do cadastro do paciente' : estadoCampo(props.campo.estado).rotulo
    )
    const exibir = (v?: string | null) => !v ? 'vazio'
      : props.opcoes?.find(o => o.valor === v)?.rotulo ?? (props.tipo === 'date' ? formatarData(v) : v)

    const nota = computed(() => {
      const pagina = `p. ${props.campo.pagina}`
      switch (props.campo.estado) {
        case 'vazio': return `Não preenchido • original, ${pagina}`
        case 'conferido': return `Conferido • original, ${pagina}`
        case 'editado': return `Preenchido na revisão • ${pagina}`
        case 'incerto': return `${props.campo.nota ?? 'Leitura incerta'} • ${pagina}`
        case 'nao_consta': return `Não consta no original • não bloqueia`
        default: return `Sugestão da IA • conferir antes de aprovar`
      }
    })

    const podeConfirmar = computed(() =>
      props.campo.estado === 'incerto' || props.campo.estado === 'sugerido'
    )

    function aoAlterar(evento: Event) {
      emit('atualizar', (evento.target as HTMLInputElement | HTMLSelectElement).value)
    }

    return { id, origem, icone, descricaoEstado, exibir, nota, podeConfirmar, aoAlterar }
  }
})
</script>

<style scoped>
.campo {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.campo__rotulo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
}

.campo__icone {
  display: inline-flex;
  color: var(--cor-texto-fraco);
  cursor: help;
}

/* Origem do valor: cor + ícone (o ícone ajuda quem não distingue as cores) */
.campo--conferido .campo__icone {
  color: var(--cor-sucesso);
}

.campo--conferido :deep(input),
.campo--conferido :deep(select) {
  border-color: var(--cor-sucesso);
}

.campo--sugerido .campo__icone {
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  background: #f1ebfe;
  color: #6d28d9;
  font-size: 11px;
}

.campo--sugerido :deep(input),
.campo--sugerido :deep(select) {
  border-color: #a78bfa;
}

.campo--editado .campo__icone {
  color: var(--cor-info);
}

.campo--editado:not(.campo--banco) :deep(input),
.campo--editado:not(.campo--banco) :deep(select) {
  border-color: var(--cor-info);
}

.campo.campo--banco .campo__icone {
  color: var(--cor-alerta);
}

.campo--banco :deep(input),
.campo--banco :deep(select) {
  background: #fff8db;
}

.campo__origem {
  display: none;
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 10;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  background: var(--cor-superficie);
  box-shadow: var(--sombra);
  font-size: 12px;
}

.campo:hover .campo__origem,
.campo:focus-within .campo__origem {
  display: flex;
}

.campo__origem button {
  border: 0;
  background: none;
  font: inherit;
  font-weight: 600;
  color: var(--cor-info);
  cursor: pointer;
}

.campo--incerto .campo__icone {
  color: var(--cor-alerta);
}

.campo__controle {
  display: flex;
  gap: 6px;
}

.campo__controle input,
.campo__controle select {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  background: var(--cor-superficie);
  font: inherit;
  color: var(--cor-texto);
}

.campo--incerto input,
.campo--incerto select {
  border-color: #e3b341;
  background: var(--cor-alerta-suave);
}

.campo--sugerido input,
.campo--sugerido select,
.campo--nao_consta input {
  color: var(--cor-texto-suave);
}

.campo__botao {
  display: grid;
  place-items: center;
  width: 38px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  background: var(--cor-superficie);
  color: var(--cor-texto-suave);
}

.campo__botao:hover {
  background: var(--cor-fundo);
}

.campo__botao--confirmar {
  color: var(--cor-sucesso);
}

.campo__botao--confirmar:hover {
  background: var(--cor-sucesso-suave);
}

.campo__nota {
  margin: 0;
  font-size: 11px;
  color: var(--cor-texto-suave);
}

.campo--incerto .campo__nota {
  color: var(--cor-alerta);
}

.campo__controle>.campo-colaborador,
.campo__controle>.campo-cidade {
  flex: 1;
}
</style>
