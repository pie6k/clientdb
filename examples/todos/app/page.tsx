import { Project } from "./project";
import { Providers } from "./providers";
import "./style.css";

export default function Page() {
  return (
    <main>
      <Providers>
        <Project />
      </Providers>
    </main>
  );
}
