<template>
  <dialog ref="caixa" class="dialogo" @close="$emit('fechar')">
    <div class="dialogo__corpo">
      <h3>Conferir antes de aprovar</h3>

      <section>
        <h4>Cadastro do paciente</h4>
        <p v-if="previa.resumo.pacienteCriado">Um paciente novo será cadastrado: <b>{{ nome }}</b>.</p>
        <p v-else-if="!previa.pacienteAlterado.length">Nada muda no cadastro de <b>{{ nome }}</b>.</p>
        <table v-else class="dialogo__tabela">
          <thead><tr><th>Campo</th><th>Hoje</th><th>Passa a ser</th></tr></thead>
          <tbody>
            <tr v-for="m in previa.pacienteAlterado" :key="m.campo">
              <td>{{ rotulo(m.campo) }}</td>
              <td>{{ texto(m.campo, m.anterior) }}</td>
              <td><b>{{ texto(m.campo, m.posterior) }}</b></td>
            </tr>
          </tbody>
        </table>
      </section>

      <section v-if="previa.transfusoesAlteradas.length">
        <h4>Transfusões já no prontuário que mudam</h4>
        <table class="dialogo__tabela">
          <thead><tr><th>Doação</th><th>Campo</th><th>Hoje</th><th>Passa a ser</th></tr></thead>
          <tbody>
            <tr v-for="m in previa.transfusoesAlteradas" :key="m.campo">
              <td>{{ m.campo.slice(0, m.campo.lastIndexOf('.')) }}</td>
              <td>{{ rotulo(campoDe(m.campo)) }}</td>
              <td>{{ texto(campoDe(m.campo), m.anterior) }}</td>
              <td><b>{{ texto(campoDe(m.campo), m.posterior) }}</b></td>
            </tr>
          </tbody>
        </table>
      </section>

      <section v-if="previa.examesAlterados.length">
        <h4>Pesquisas e kits já no prontuário que mudam</h4>
        <table class="dialogo__tabela">
          <thead><tr><th>Registro</th><th>Campo</th><th>Hoje</th><th>Passa a ser</th></tr></thead>
          <tbody>
            <tr v-for="m in previa.examesAlterados" :key="m.campo + m.posterior">
              <td>{{ registroDe(m.campo) }}</td>
              <td>{{ rotulo(campoDe(m.campo)) }}</td>
              <td>{{ texto(campoDe(m.campo), m.anterior) }}</td>
              <td><b>{{ texto(campoDe(m.campo), m.posterior) }}</b></td>
            </tr>
          </tbody>
        </table>
      </section>

      <section>
        <h4>Entra no prontuário</h4>
        <p>
          {{ previa.resumo.transfusoesCriadas }} transfusão(ões), {{ previa.resumo.pesquisasCriadas }} pesquisa(s)
          e {{ previa.resumo.kitsCriados }} kit(s) DiaCell/DiaPanel.
        </p>
      </section>

      <section v-if="previa.avisos.length">
        <h4>Não entra ou entra incompleto</h4>
        <ul>
          <li v-for="aviso in previa.avisos" :key="aviso">{{ aviso }}</li>
        </ul>
      </section>

      <div class="dialogo__botoes">
        <button type="button" class="botao" @click="fechar">Voltar à revisão</button>
        <button type="button" class="botao botao--primario" @click="confirmar">Confirmar e aprovar</button>
      </div>
    </div>
  </dialog>
</template>

<script lang="ts">
import { defineComponent, onMounted, PropType, ref } from 'vue'
import { PreviaAprovacaoApi } from '@/services/api'
import { traduzirAboRh, traduzirRaca, traduzirResultadoTeste, traduzirSexo } from '@/domain/traducao'
import { formatarData } from '@/utils/formatacao'

const ROTULOS: Record<string, string> = {
  nome: 'Nome', dataNascimento: 'Data de nascimento', prontuario: 'Prontuário', sexo: 'Sexo', raca: 'Raça/cor',
  aboRh: 'ABO/Rh', nomeMae: 'Nome da mãe', nomePai: 'Nome do pai', nomeSocial: 'Nome social', cpf: 'CPF',
  cartaoSus: 'Cartão SUS', diagnostico: 'Diagnóstico', alergias: 'Alergias', municipio: 'Município',
  dataEnvio: 'Data do envio', tipoHemocomponente: 'Hemocomponente', grsRhd: 'GR.S/RhD', volMl: 'Volume (ml)',
  testesPai: 'PAI', provaCruzada: 'Prova cruzada', cidadeDestino: 'Destino', instituicaoDestino: 'Instituição',
  responsavelLiberacao: 'Responsável', lote: 'Lote do kit', tecnica: 'Técnica utilizada', observacao: 'Observação',
  interpretacao: 'Interpretação', solicitante: 'Solicitante', responsavelPesquisa: 'Responsável', anticorpo: 'Anticorpo',
  lissCoombs: 'LISS/Coombs', enzima: 'Enzima', frio: '4 °C', tad: 'TAD', pai: 'PAI', autocontrole: 'Autocontrole',
  dcScreening: 'DC-Screening', autocontroleLissCoombs: 'Autocontrole LISS/Coombs', autocontroleEnzima: 'Autocontrole enzima',
  autocontroleFrio: 'Autocontrole 4 °C', especificidade: 'Especificidade', amostra: 'Amostra', metodologia: 'Metodologia'
}

const TRADUCAO: Record<string, (v: string) => string> = {
  sexo: traduzirSexo, raca: traduzirRaca, aboRh: traduzirAboRh, grsRhd: traduzirAboRh,
  testesPai: traduzirResultadoTeste, provaCruzada: traduzirResultadoTeste, tad: traduzirResultadoTeste,
  pai: traduzirResultadoTeste, autocontrole: traduzirResultadoTeste, dcScreening: traduzirResultadoTeste
}

// Resumo do POST /fichas/:id/aprovar/previa: o que muda no cadastro e o que entra de novo.
export default defineComponent({
  name: 'DialogoResumoAprovacao',
  props: {
    previa: { type: Object as PropType<PreviaAprovacaoApi>, required: true },
    nome: { type: String, default: '' }
  },
  emits: ['confirmar', 'fechar'],
  setup(_props, { emit }) {
    const caixa = ref<HTMLDialogElement | null>(null)
    onMounted(() => caixa.value?.showModal())

    function fechar() {
      caixa.value?.close()
    }

    function confirmar() {
      emit('confirmar')
      fechar()
    }

    const rotulo = (campo: string) => ROTULOS[campo] ?? campo
    const campoDe = (caminho: string) => caminho.slice(caminho.lastIndexOf('.') + 1)
    // "DiaCell 2025-12-10.célula 1.frio" → "DiaCell 10/12/2025 • célula 1"
    const registroDe = (caminho: string) =>
      caminho.slice(0, caminho.lastIndexOf('.')).replace(/\d{4}-\d{2}-\d{2}/, (data) => formatarData(data)).replace('.', ' • ')
    function texto(campo: string, valor: string | null): string {
      if (valor === null || valor === '') return 'vazio'
      if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return formatarData(valor)
      return TRADUCAO[campo]?.(valor) || valor
    }

    return { caixa, fechar, confirmar, rotulo, campoDe, registroDe, texto }
  }
})
</script>

<style scoped>
.dialogo {
  width: min(680px, calc(100vw - 32px));
  padding: 0;
  border: 0;
  border-radius: var(--raio-grande);
  box-shadow: 0 16px 48px rgba(31, 35, 40, 0.25);
}

.dialogo::backdrop {
  background: rgba(31, 35, 40, 0.45);
}

.dialogo__corpo {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 22px;
  max-height: 85vh;
  overflow: auto;
  font-size: 13px;
}

.dialogo__corpo h3 {
  margin: 0;
  font-size: 17px;
}

.dialogo__corpo h4 {
  margin: 0 0 6px;
  font-size: 14px;
}

.dialogo__corpo p,
.dialogo__corpo ul {
  margin: 0;
  color: var(--cor-texto-suave);
}

.dialogo__tabela {
  width: 100%;
  border-collapse: collapse;
}

.dialogo__tabela th,
.dialogo__tabela td {
  padding: 6px 8px;
  border-bottom: 1px solid var(--cor-borda);
  text-align: left;
}

.dialogo__botoes {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
