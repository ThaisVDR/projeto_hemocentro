<template>
  <section>
    <PageHeader
      titulo="Consulta de prontuário"
      subtitulo="Consulte informações conferidas, histórico e documentos de origem."
    >
      <button v-if="!pacienteId" type="button" class="botao" :disabled="exportando" @click="exportarExcel">
        <Download :size="16" /> {{ exportando ? 'Exportando…' : 'Exportar Excel' }}
      </button>
      <router-link v-if="pacienteId" :to="{ name: 'prontuarios' }" class="botao">
        <ArrowLeft :size="16" /> Voltar à busca
      </router-link>
      <router-link v-if="pacienteId" :to="{ name: 'ficha-completa', params: { pacienteId } }" class="botao botao--primario">
      <FileText :size="16" /> Ver ficha completa
     </router-link>
    </PageHeader>

    <template v-if="!pacienteId">
      <form class="cartao busca" @submit.prevent="buscar">
        <label>
          Nome do Paciente
          <input v-model="nome" type="text" placeholder="Digite o nome do paciente" />
        </label>

        <label>
          Data de nascimento
          <CampoData v-model="dataNascimento" />
        </label>

        <label>
          Nome da Mãe
          <input v-model="nomeMae" type="text" />
        </label>

        <button type="submit" class="botao botao--primario" :disabled="!podeBuscar || carregando">
          Buscar paciente
        </button>
      </form>

      <p v-if="carregando" class="estado">Buscando pacientes…</p>
      <p v-else-if="erro" class="estado estado--erro">{{ erro }}</p>
      <p v-else-if="pacientes && pacientes.length === 0" class="estado">
        Nenhum paciente encontrado. Confira a grafia do nome ou busque também pelo nome da mãe.
      </p>
      <div v-else-if="pacientes" class="cartao resultados">
        <p class="resultados__titulo">
          {{ total }} paciente(s) encontrado(s)
          <template v-if="total > pacientes.length">
            — mostrando os {{ pacientes.length }} primeiros; refine a busca
          </template>
        </p>

        <ul class="resultados__lista">
          <li v-for="paciente in pacientes" :key="paciente.id">
            <router-link :to="{ name: 'prontuarios', params: { pacienteId: paciente.id } }" class="resultado">
              <span class="resultado__avatar">{{ iniciais(paciente.nome) }}</span>

              <span class="resultado__dados">
                <strong>{{ paciente.nome }}</strong>
                <small>
                  Nascimento: {{ formatarData(paciente.dataNascimento) || 'não informado' }}
                  • Mãe: {{ paciente.nomeMae || 'não informada' }}
                </small>
              </span>

              <span class="resultado__destaques">
                <span v-if="paciente.prontuario" class="selo selo--neutro">
                  Prontuário {{ paciente.prontuario }}
                </span>
                <span v-if="paciente.racaCor" class="selo selo--perigo">
                  {{ traduzirRaca(paciente.racaCor) }}
                </span>
                <span v-if="paciente.aboRh" class="selo selo--neutro">
                  {{ traduzirAboRh(paciente.aboRh) }}
                </span>
                <span class="selo selo--neutro">
                  {{ paciente.fichasValidadas }} ficha(s) validada(s)
                </span>
              </span>

              <ChevronRight :size="18" class="resultado__seta" />
            </router-link>
          </li>
        </ul>
      </div>
    </template>

    <template v-else>
      <p v-if="carregandoPaciente" class="estado">Carregando prontuário…</p>
      <p v-else-if="erroPaciente" class="estado estado--erro">{{ erroPaciente }}</p>
      <template v-else-if="paciente">
        <CabecalhoPaciente :paciente="paciente" />
        <PerfilTransfusional :paciente="paciente" />
        <HistoricoPaciente :paciente-id="paciente.id" />
      </template>
    </template>
  </section>
</template>

<script lang="ts">
import HistoricoPaciente from '@/components/prontuario/HistoricoPaciente.vue'
import { traduzirAboRh, traduzirRaca } from '@/domain/traducao'
import PageHeader from '@/components/PageHeader.vue'
import { computed, defineComponent, ref, watch } from 'vue'
import CampoData from '@/components/CampoData.vue'
import { buscarPaciente, buscarPacientes, exportarProntuarios, PacienteDetalheApi, PacienteResumoApi } from '@/services/api'
import { avisar } from '@/composables/useAvisos'
import { ChevronRight, ArrowLeft, Download, FileText } from '@lucide/vue'
import { formatarData, iniciais } from '@/utils/formatacao'
import { useRoute } from 'vue-router'
import CabecalhoPaciente from '@/components/prontuario/CabecalhoPaciente.vue'
import PerfilTransfusional from '@/components/prontuario/PerfilTransfusional.vue'

export default defineComponent({
  name: 'ProntuarioView',
  components: { PageHeader, CampoData, ChevronRight, ArrowLeft, Download, FileText, CabecalhoPaciente, PerfilTransfusional, HistoricoPaciente },
  setup() {
    const nome = ref('')
    const dataNascimento = ref('')
    const nomeMae = ref('')
    const carregando = ref(false)
    const erro = ref<string | null>(null)
    const pacientes = ref<PacienteResumoApi[] | null>(null)
    const total = ref(0)
    const rota = useRoute()
    const pacienteId = computed(() => (rota.params.pacienteId as string | undefined) || null)
    const paciente = ref<PacienteDetalheApi | null>(null)
    const carregandoPaciente = ref(false)
    const erroPaciente = ref<string | null>(null)

    // Valida se ao menos um filtro foi preenchido para habilitar o botão
    const podeBuscar = computed(() => {
      return !!(nome.value.trim() || dataNascimento.value || nomeMae.value.trim())
    })

    async function buscar() {
      if (!podeBuscar.value) return

      carregando.value = true
      erro.value = null

      try {
        const resposta = await buscarPacientes({
          nome: nome.value.trim() || undefined,
          dataNascimento: dataNascimento.value || undefined,
          nomeMae: nomeMae.value.trim() || undefined
        })
        pacientes.value = resposta.itens
        total.value = resposta.total
      } catch (e) {
        erro.value = (e as Error).message
        pacientes.value = null
        total.value = 0
      } finally {
        carregando.value = false
      }
    }

    async function carregarPaciente(id: string | null) {
      paciente.value = null
      erroPaciente.value = null
      if (!id) return

      carregandoPaciente.value = true
      try {
        paciente.value = await buscarPaciente(id)
      } catch (e) {
        erroPaciente.value = (e as Error).message
      } finally {
        carregandoPaciente.value = false
      }
    }

    watch(pacienteId, carregarPaciente, { immediate: true })

    const exportando = ref(false)
    async function exportarExcel() {
      exportando.value = true
      try {
        const { blob, nome } = await exportarProntuarios()
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = nome
        link.click()
        URL.revokeObjectURL(link.href)
      } catch (e) {
        avisar('erro', (e as Error).message)
      } finally {
        exportando.value = false
      }
    }

    return {
      exportando,
      exportarExcel,
      traduzirAboRh,
      traduzirRaca,
      nome,
      dataNascimento,
      nomeMae,
      podeBuscar,
      carregando,
      erro,
      pacientes,
      total,
      buscar,
      iniciais,
      formatarData,
      pacienteId,
      paciente,
      carregandoPaciente,
      erroPaciente
    }
  }
})
</script>

<style scoped>
.busca {
  display: grid;
  grid-template-columns: 2fr 1fr 2fr auto;
  gap: 12px;
  align-items: end;
}

.busca label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
}

.busca input {
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio);
  font: inherit;
}

.resultados {
  margin-top: 16px;
  padding: 8px 0;
}

.resultados__titulo {
  margin: 8px 20px 4px;
  font-size: 12px;
  color: var(--cor-texto-suave);
}

.resultados__lista {
  margin: 0;
  padding: 0;
  list-style: none;
}

.resultado {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 20px;
  border-top: 1px solid var(--cor-borda);
}

.resultado:hover {
  background: var(--cor-fundo);
}

.resultado__avatar {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--cor-primaria-suave);
  color: var(--cor-primaria);
  font-size: 13px;
  font-weight: 700;
}

.resultado__dados {
  flex: 1;
  min-width: 0;
}

.resultado__dados strong {
  display: block;
  font-weight: 600;
}

.resultado__dados small {
  font-size: 12px;
  color: var(--cor-texto-suave);
}

.resultado__destaques {
  display: flex;
  gap: 6px;
}

.resultado__seta {
  color: var(--cor-texto-fraco);
}
</style>