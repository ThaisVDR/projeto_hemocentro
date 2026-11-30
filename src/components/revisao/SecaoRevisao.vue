<template>
  <section
    class="secao"
    :class="{ 'secao--recolhida': fechada, 'secao--editando': editando }"
    :id="numero ? `secao-${numero}` : undefined"
  >
    <header class="secao__cabecalho" :class="{ 'secao__cabecalho--clicavel': previa }" @click="vendo = previa && !vendo">
      <div class="secao__titulo">
        <span v-if="numero" class="secao__numero">{{ numero }}</span>
        <div>
          <h3>{{ titulo }} <span v-if="pagina" class="secao__pagina">— Pág. {{ pagina }}</span></h3>
          <p v-if="subtitulo">{{ subtitulo }}</p>
        </div>
      </div>
      <span v-if="etiqueta" class="secao__etiqueta">{{ etiqueta }}</span>
      <button v-if="fechada && !previa" type="button" class="secao__abrir" title="Preencher esta seção" @click="aberta = true">
        <Plus :size="18" />
      </button>
      <button v-if="previa && editavel" type="button" class="secao__abrir" title="Editar esta seção" @click.stop="previa = false">
        <Pencil :size="16" />
      </button>
    </header>
    <fieldset v-if="!fechada" class="secao__conteudo" :class="{ 'secao__previa': previa }" :disabled="previa">
      <slot />
    </fieldset>
    <ul v-if="pendentes.length && editando" class="secao__pendencias" role="alert">
      <li v-for="p in pendentes" :key="p">{{ p }}</li>
    </ul>
    <footer v-if="!fechada && !previa && editavel" class="secao__rodape">
      <button type="button" class="botao" :disabled="salvando" @click="cancelando = true">Cancelar</button>
      <button type="button" class="botao botao--primario" :disabled="salvando" @click="gravar">Salvar</button>
    </footer>
    <DialogoConfirmacao
      v-if="cancelando"
      :titulo="`Cancelar ${titulo}?`"
      :texto="vazio
        ? `Todos os campos da seção ${titulo} ficam vazios e nada dela será gravado no banco. As outras seções não mudam.`
        : `As alterações feitas nesta seção desde o último salvamento serão descartadas.`"
      rotulo-confirmar="Descartar"
      @confirmar="descartar"
      @fechar="cancelando = false"
    />
  </section>
</template>

<script lang="ts">
import { defineComponent, PropType } from 'vue'
import { Pencil, Plus } from '@lucide/vue'
import DialogoConfirmacao from '@/components/DialogoConfirmacao.vue'

export default defineComponent({
  name: 'SecaoRevisao',
  components: { DialogoConfirmacao, Pencil, Plus },
  props: {
    titulo: { type: String, required: true },
    numero: { type: Number, default: 0 },
    subtitulo: { type: String, default: '' },
    pagina: { type: Number, default: 0 },
    etiqueta: { type: String, default: '' },
    recolhida: { type: Boolean, default: false }, // nada lido do documento: só o cabeçalho, até clicar no +
    editavel: { type: Boolean, default: false }, // mostra Salvar/Cancelar
    dados: { type: Array as PropType<object[]>, default: () => [] }, // o que o Cancelar devolve ao estado anterior
    salvar: { type: Function as PropType<() => Promise<boolean>>, default: async () => true },
    // O que impede salvar/fechar a seção (obrigatório vazio, colaborador ou cidade fora do cadastro)
    pendencias: { type: Function as PropType<() => string[] | Promise<string[]>>, default: () => [] },
    // A seção em branco (mesma ordem de "dados"): com ela, Descartar esvazia a seção em vez de voltar ao salvo
    vazio: { type: Function as PropType<() => object[]>, default: undefined }
  },
  // editando = aberta com Salvar/Cancelar; a tela trava o Aprovar enquanto alguma estiver assim
  emits: ['editando'],
  data: () => ({ aberta: false, previa: false, vendo: false, salvou: false, salvando: false, cancelando: false, copia: null as string | null, pendentes: [] as string[] }),
  computed: {
    // salva: só o cabeçalho; clicar nele mostra/esconde a prévia
    fechada(): boolean { return (this.recolhida && !this.aberta) || (this.previa && !this.vendo) },
    editando(): boolean { return this.editavel && !this.fechada && !this.previa }
  },
  watch: {
    editando: { handler(valor: boolean) { this.$emit('editando', valor) }, immediate: true },
    // Ficha carregada de novo (objetos trocados): a cópia do Cancelar passa a ser o que veio do backend
    dados(novos: object[], antigos: object[] | undefined) {
      if (!antigos || novos.some((d, i) => d !== antigos[i])) this.fotografar()
    }
  },
  mounted() { this.fotografar() },
  beforeUnmount() { this.$emit('editando', false) },
  methods: {
    async gravar() {
      this.salvando = true
      try {
        this.pendentes = await this.pendencias()
      } catch {
        this.pendentes = ['Não foi possível conferir colaboradores e cidades agora. Tente salvar de novo.']
      }
      if (this.pendentes.length) {
        this.salvando = false
        return
      }
      if (await this.salvar()) {
        Object.assign(this, { previa: true, vendo: false, salvou: true })
        this.fotografar()
      }
      this.salvando = false
    },
    // Cópia do que está salvo (ou do que veio da leitura): é para onde o Cancelar volta.
    fotografar() {
      this.copia = JSON.stringify(this.dados)
    },
    // Com "vazio", esvazia a seção e grava já: o descartado sai do rascunho e não entra no banco ao aprovar.
    // Sem ele, volta cada objeto/lista de "dados" à última cópia. Só esta seção muda.
    async descartar() {
      const fonte = this.vazio ? this.vazio() : this.copia ? (JSON.parse(this.copia) as object[]) : null
      fonte?.forEach((novo, i) => {
        const alvo = this.dados[i]
        // Object.assign mantém o que o vazio não tem (ex.: "indice", a posição da pesquisa no backend)
        if (Array.isArray(alvo)) alvo.splice(0, alvo.length, ...(novo as unknown[]))
        else Object.assign(alvo, novo)
      })
      if (this.vazio) {
        Object.assign(this, { aberta: false, vendo: false, previa: false, salvou: false, pendentes: [] })
        if (await this.salvar()) this.fotografar()
        return
      }
      // Fecha a seção: com dados, fica só o cabeçalho (lápis para editar); sem leitura, volta ao +
      Object.assign(this, { aberta: false, vendo: false, previa: this.salvou || !this.recolhida, pendentes: [] })
    }
  }
})
</script>

<style scoped>
.secao {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 20px;
  padding: 0 18px 20px;
  border: 1px solid var(--cor-borda);
  border-radius: var(--raio-grande);
  scroll-margin-top: 72px;
}

.secao__cabecalho {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin: 0 -18px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--cor-borda);
  border-radius: var(--raio-grande) var(--raio-grande) 0 0;
  background: var(--cor-primaria-suave);
}

.secao--recolhida {
  padding-bottom: 0;
}

.secao--recolhida .secao__cabecalho {
  align-items: center;
  border-bottom: 0;
  border-radius: var(--raio-grande);
}

.secao__titulo {
  margin-right: auto;
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.secao__numero {
  display: inline-grid;
  flex-shrink: 0;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--cor-primaria);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

h3 {
  font-size: 17px;
  color: var(--cor-primaria-escura);
}

.secao__pagina {
  font-weight: 500;
  color: var(--cor-texto-suave);
}

p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--cor-texto-suave);
}

.secao__etiqueta {
  font-size: 11px;
  color: var(--cor-texto-suave);
  white-space: nowrap;
}
.secao__abrir {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--cor-primaria);
}

.secao__abrir:hover {
  background: var(--cor-borda);
}
.secao__cabecalho--clicavel {
  cursor: pointer;
}

.secao__conteudo {
  display: contents;
}

.secao__previa :deep(button) {
  display: none;
}

.secao__previa :deep(:is(input, select, textarea)) {
  appearance: none;
  border-color: transparent;
  background: transparent;
  color: var(--cor-texto);
  opacity: 1;
}

.secao__pendencias {
  margin: 0;
  padding: 10px 12px 10px 28px;
  border: 1px solid #c62828;
  border-radius: var(--raio);
  background: #fbebeb;
  color: #8e1b1b;
  font-size: 13px;
}

.secao__rodape {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--cor-borda);
}
</style>
