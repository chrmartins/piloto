# openbot-piloto

## Como rodar em desenvolvimento

Requisito: Node 22+ (exigido pelo `concurrently` 10). O backend sozinho (`node --watch`) precisa apenas de Node 18.11+.

```bash
npm install
npm run dev
```

Sobe backend e frontend juntos, com logs prefixados por `[back]` e `[front]`. `Ctrl+C` encerra os dois; se um cair, o outro também é encerrado.

| Serviço  | Porta | URL                    |
| -------- | ----- | ---------------------- |
| Backend  | 3000  | http://localhost:3000  |
| Frontend | 5173  | http://localhost:5173  |

O frontend faz proxy de `/health` para o backend.

Para mudar a porta do backend, use a variável `PORT` (o proxy do frontend acompanha):

```bash
PORT=4000 npm run dev
```

### Limitação conhecida

Se a porta 3000 já estiver ocupada, o erro aparece em `[back]`, mas o backend (`node --watch`) fica aguardando mudanças e o frontend continua no ar. Nesse caso, libere a porta e pressione `Ctrl+C` para reiniciar o `npm run dev`.
