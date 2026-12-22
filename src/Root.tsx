import App from "./AppNeo";
import { UpdateToast } from "./components/UpdateToast";
import { useIsMobile } from "./hooks/useIsMobile";
import MobileApp from "./mobile/MobileApp";

export default function Root() {
	const mobile = useIsMobile();
	return (
		<>
			<a href="#conteudo" className="skip-link">
				Pular para o conteúdo
			</a>
			<UpdateToast />
			{mobile ? <MobileApp /> : <App />}
		</>
	);
}
