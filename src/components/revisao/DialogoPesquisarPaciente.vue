<template>
  <dialog ref="caixa" class="dialogo" @close="$emit('fechar')">
    <div class="dialogo__corpo">
      <h3>Pesquisar paciente</h3>
      <p>Se a ficha é de um paciente já cadastrado, selecione-o: os dados dele entram na revisão e a ficha vai
        para o prontuário dele ao aprovar.</p>

      <form class="dialogo__busca" @submit.prevent="pesquisar">
        <input v-model="busca" type="search" placeholder="Nome do paciente" aria-label="Nome do paciente" />
        <button type="submit" class="botao" :disabled="carregando"><Search :size="14" /> Pesquisar</button>
      </form>

      <p v-if="erro" class="mensagem mensagem--alerta">{{ erro }}</p>
      <p v-else-if="carregando">Pesquisando…</p>
      <p v-else-if="pesquisado && !pacientes.length">Nenhum paciente com esse nome.</p>

      <table v-if="pacientes.length" class="dialogo__tabela">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Data de nascimento</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in pacientes" :key="p.id">
            <td>{{ p.nome }}</td>
            <td>{{ formatarData(p.dataNascimento) || '—' }}</td>
            <td><button type="button" class="botao botao--primario" @click="selecionar(p.id)">Selecionar</button></td>
          </tr>
        </tbody>
      </table>
      <p v-if="total > pacientes.length" class="dialogo__dica">
        Mostrando {{ pacientes.length }} de {{ total }}. Digite mais do nome para achar mais rápido.
      </p>

      <div class="dialogo__botoes">
        <button type="button" class="botao" @click="fechar">Cancelar</button>
      </div>
    </div>
  </dialog>
</template>

<script lang="ts">
import { defineComponent, onMounted, ref } from 'vue'
import { Search } from '@lucide/vue'
import { buscarPacientes, PacienteResumoApi } from '@/services/api'
import { formatarData } from '@/utils/formatacao'

// Lista de pacientes (nome e nascimento) com busca por nome. Abre já pesquisando o nome lido na ficha.
export default defineComponent({
  name: 'DialogoPesquisarPaciente',
  components: { Search },
  props: {
    nomeInicial: { type: String, default: '' }
  },
  emits: ['selecionar', 'fechar'],
  setup(props, { emit }) {
    const caixa = ref<HTMLDialogElement | null>(null)
    // Só o primeiro nome: a IA pode ter lido o sobrenome errado
    const busca = ref(props.nomeInicial.trim().split(/\s+/)[0] ?? '')
    const pacientes = ref<PacienteResumoApi[]>([])
    const total = ref(0)
    const carregando = ref(false)
    const pesquisado = ref(false)
    const erro = ref('')

    async function pesquisar() {
      erro.value = ''
      if (!busca.value.trim()) {
        erro.value = 'Digite pelo menos parte do nome.'
        return
      }
      carregando.value = true
      try {
        const resposta = await buscarPacientes({ nome: busca.value.trim() })
        pacientes.value = resposta.itens
        total.value = resposta.total
        pesquisado.value = true
      } catch (e) {
        erro.value = (e as Error).message
      } finally {
        carregando.value = false
      }
    }

    function fechar() {
      caixa.value?.close()
    }

    function selecionar(id: string) {
      emit('selecionar', id)
      fechar()
    }

    onMounted(() => {
      caixa.value?.showModal()
      if (busca.value) pesquisar()
    })

    return { caixa, busca, pacientes, total, carregando, pesquisado, erro, pesquisar, fechar, selecionar, formatarData }
  }
})
</script>

<style scoped>
.dialogo {
  width: min(620px, calc(100vw - 32px));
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
  max-height: 80vh;
  overflow: auto;
}

.dialogo__corpo h3 {
  margin: 0;
  font-size: 17px;
}

.dialogo__corpo p {
  margin: 0;
  font-size: 13px;
  color: var(--cor-texto-suave);
}

.dialogo__busca {
  display: flex;
  gap: 8px;
}

.dialogo__busca input {
  flex: 1;
  padding: 8px;
  border: 1px solid var(--cor-borda);
  border-radius: 6px;
  font: inherit;
}

.dialogo__tabela {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.dialogo__tabela th,
.dialogo__tabela td {
  padding: 8px;
  border-bottom: 1px solid var(--cor-borda);
  text-align: left;
}

.dialogo__tabela td:last-child {
  text-align: right;
}

.dialogo__botoes {
  display: flex;
  justify-content: flex-end;
}
</style>
