import App from "./AppNeo";
import { useIsMobile } from "./hooks/useIsMobile";
import MobileApp from "./mobile/MobileApp";

export default function Root() {
	const mobile = useIsMobile();
	return (
		<>
			<a href="#conteudo" className="skip-link">
				Pular para o conteúdo
			</a>
			{mobile ? <MobileApp /> : <App />}
		</>
	);
}
