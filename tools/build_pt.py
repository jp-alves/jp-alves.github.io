#!/usr/bin/env python3
"""Build the Brazilian Portuguese pages (pt/*.html) from the English pages.

Run from the site root after editing any English page:
    python3 tools/build_pt.py

The script copies each English page, fixes relative paths for the pt/ folder,
flips the language switch, and swaps every English string for its pt-BR
translation below. It prints any visible text it could not translate.
"""
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["index.html", "about.html", "portfolio.html", "publications.html", "cv.html", "contact.html"]

# Applied to every page. Longest strings are replaced first.
COMMON = {
    "Skip to content": "Pular para o conteúdo",
    'aria-label="João Alves, home"': 'aria-label="João Alves, início"',
    'aria-label="Main"': 'aria-label="Principal"',
    'aria-label="Language"': 'aria-label="Idioma"',
    '.html">Home</a>': '.html">Início</a>',
    '.html" aria-current="page">Home</a>': '.html" aria-current="page">Início</a>',
    '.html">About</a>': '.html">Sobre</a>',
    '.html" aria-current="page">About</a>': '.html" aria-current="page">Sobre</a>',
    '.html">Portfolio</a>': '.html">Portfólio</a>',
    '.html" aria-current="page">Portfolio</a>': '.html" aria-current="page">Portfólio</a>',
    '.html">Contact</a>': '.html">Contato</a>',
    '.html">Publications</a>': '.html">Publicações</a>',
    '.html" aria-current="page">Publications</a>': '.html" aria-current="page">Publicações</a>',
    '.html" aria-current="page">Contact</a>': '.html" aria-current="page">Contato</a>',
    "Back to top": "Voltar ao topo",
    'class="last-updated">Last updated <time': 'class="last-updated">Atualizado em <time',
    "Based in São Paulo, Brazil (UTC−3).": "Moro em São Paulo, Brasil (UTC−3).",
    "São Paulo, Brazil": "São Paulo, Brasil",
    "Get in touch": "Entre em contato",
    "Code on GitHub": "Código no GitHub",
    "University of São Paulo, ANP PRH 33.1": "Universidade de São Paulo, ANP PRH 33.1",
    "University of São Paulo": "Universidade de São Paulo",
    "MBA in Data Science and Analytics": "MBA em Data Science e Analytics",
    "Undergraduate research assistant": "Bolsista de iniciação científica",
    "Graduate research assistant": "Bolsista de pesquisa (pós-graduação)",
    "Data analyst": "Analista de dados",
    "Python, SQL, C, R (basic)": "Python, SQL, C, R (básico)",
    ">Education<": ">Formação<",
    # project kinds, tags and alts (home + portfolio)
    "> MBA thesis<": "> TCC do MBA<",
    "> Research<": "> Pesquisa<",
    "> Geostatistics<": "> Geoestatística<",
    "> Regression<": "> Regressão<",
    "> Tool<": "> Ferramenta<",
    "<li>Petrophysics</li>": "<li>Petrofísica</li>",
    "<li>Statistics</li>": "<li>Estatística</li>",
    "<li>Geospatial</li>": "<li>Geoespacial</li>",
    "<li>Regression</li>": "<li>Regressão</li>",
    "<li>Chrome extension</li>": "<li>Extensão do Chrome</li>",
    "<li>Time series</li>": "<li>Séries temporais</li>",
    'alt="Geological map of the Tapajós Province with known gold deposits"': 'alt="Mapa geológico da Província do Tapajós com depósitos de ouro conhecidos"',
    'alt="Chart of PRIO3 returns after news by sentiment"': 'alt="Gráfico dos retornos da PRIO3 após notícias, por sentimento"',
    'alt="Maps of predicted density, porosity and permeability"': 'alt="Mapas previstos de densidade, porosidade e permeabilidade"',
    'alt="Chart of Brazilian flight traffic"': 'alt="Gráfico do tráfego aéreo no Brasil"',
    'alt="Rose diagrams of lineament orientations"': 'alt="Diagramas de roseta das orientações dos lineamentos"',
    'alt="Scatter plot of porosity against permeability"': 'alt="Gráfico de dispersão de porosidade contra permeabilidade"',
    'alt="SQL Murder Mystery thumbnail"': 'alt="Miniatura do SQL Murder Mystery"',
    'alt="Histogram of simulated NPV for Argentina LNG at a US$8 LNG price"': 'alt="Histograma do VPL simulado do Argentina LNG com GNL a US$8"',
    "Can Vaca Muerta gas survive an LNG glut?": "O gás de Vaca Muerta sobrevive a um excesso de GNL?",
    'alt="Lightning Links extension home screen"': 'alt="Tela inicial da extensão Lightning Links"',
}

PER_PAGE = {
    "index.html": {
        "<title>João Alves · Data Scientist</title>": "<title>João Alves · Cientista de Dados</title>",
        "João Paulo Alves is a data scientist in São Paulo with a background in geophysics. Machine learning, NLP, SQL analytics and data pipelines.":
            "João Paulo Alves é cientista de dados em São Paulo, com formação em geofísica. Machine learning, NLP, análises em SQL e pipelines de dados.",
        "Hi there,<br> I am João!": "Olá,<br> eu sou o João!",
        "I am a Data Scientist that likes to solve complex problems using creativity, math, programming, and AI.":
            "Sou um Cientista de Dados que gosta de resolver problemas complexos usando criatividade, matemática, programação e IA.",
        "See my projects": "Ver meus projetos",
        "Scroll to discover": "Role para descobrir",
        "A geophysicist working in data science": "Um geofísico que trabalha com ciência de dados",
        "I studied geophysics at the University of São Paulo, where I spent years turning magnetic surveys, rock samples and well logs into maps of the subsurface.":
            "Estudei geofísica na Universidade de São Paulo, onde passei anos transformando levantamentos magnéticos, amostras de rocha e perfis de poço em mapas da subsuperfície.",
        "That work led me to machine learning. I used it to predict rock properties for carbon storage and to narrow the search for gold in the Amazon, and later I built data pipelines and analysis for business decisions at Itaú Unibanco, Latin America's largest private bank. I approach every problem the same way: I measure carefully, I'm honest about what the model can tell us, and I explain the result so people can act on it.":
            "Esse trabalho me levou ao machine learning. Usei essas técnicas para prever propriedades de rochas para armazenamento de carbono e para estreitar a busca por ouro na Amazônia e, depois, construí pipelines de dados e análises para decisões de negócio no Itaú Unibanco, o maior banco privado da América Latina. Trato todo problema do mesmo jeito: meço com cuidado, sou honesto sobre o que o modelo consegue dizer e explico o resultado para que as pessoas possam agir.",
        "More about me": "Mais sobre mim",
        "View my CV": "Ver meu CV",
        "<dt>Based in</dt>": "<dt>Moro em</dt>",
        "BSc Geophysics, MSc Energy, MBA Data Science": "Bacharelado em Geofísica, Mestrado em Energia, MBA em Data Science",
        "<dt>Works with</dt>": "<dt>Trabalho com</dt>",
        "Selected projects": "Projetos em destaque",
        "<span>Pause</span>": "<span>Pausar</span>",
        ">All projects<": ">Todos os projetos<",
        "Gold prospectivity in the Tapajós": "Prospectividade de ouro no Tapajós",
        "CatBoost cut the gold search area to 12.4% of the territory.":
            "O CatBoost reduziu a área de busca por ouro a 12,4% do território.",
        "Breakeven at US$7.7/MMBtu, with a 78% chance of losing value in a glut.": "Breakeven de US$7,7/MMBtu, com 78% de chance de destruir valor num excesso de oferta.",
        "News sentiment and PRIO3 returns": "Sentimento de notícias e retornos da PRIO3",
        "Returns up to 30 points higher after neutral or positive news.":
            "Retornos até 30 pontos maiores após notícias neutras ou positivas.",
        "Carbon storage in basalts": "Armazenamento de carbono em basaltos",
        "Forecasting density, porosity and permeability with ML.":
            "Previsão de densidade, porosidade e permeabilidade.",
        "15 million Brazilian flights": "15 milhões de voos no Brasil",
        "23 years of flights in DuckDB and SQL: traffic peaks, hubs and delays.":
            "23 anos de voos em DuckDB e SQL: picos de tráfego, hubs e atrasos.",
        "Magnetic lineaments clustering": "Agrupamento de lineamentos magnéticos",
        "Jenks breaks and non-parametric tests in the Ponta Grossa Arc.":
            "Jenks e testes não paramétricos no Arco de Ponta Grossa.",
        ">Porosity and permeability<": ">Porosidade e permeabilidade<",
        "Basalt core regression to screen carbon-storage reservoirs.":
            "Regressão em basaltos para triar reservatórios de carbono.",
        "Solving a crime with SQLite and pandas, from SELECTs to JOINs.":
            "Resolvendo um crime com SQLite e pandas, de SELECTs a JOINs.",
        "A lightweight Chrome extension for opening your most-used sites.":
            "Extensão do Chrome para abrir os sites que você mais usa.",
        'aria-label="Previous project"': 'aria-label="Projeto anterior"',
        'aria-label="Next project"': 'aria-label="Próximo projeto"',
        'aria-label="Choose a project"': 'aria-label="Escolha um projeto"',
        "Working on a hard problem? Tell me about it.": "Está com um problema difícil? Me conte.",
        "I'm open to data science roles, freelance projects and research collaborations.":
            "Estou aberto a vagas em ciência de dados, projetos freelance e colaborações de pesquisa.",
    },
    "about.html": {
        "<title>About · João Alves</title>": "<title>Sobre · João Alves</title>",
        "About João Paulo Alves: geophysicist turned data scientist in São Paulo.":
            "Sobre João Paulo Alves: geofísico que virou cientista de dados, em São Paulo.",
        "<h1>About me</h1>": "<h1>Sobre mim</h1>",
        "Geophysicist by training, data scientist by trade.": "Geofísico de formação, cientista de dados de profissão.",
        'alt="João Paulo Alves presenting his research at a podium"': 'alt="João Paulo Alves apresentando sua pesquisa no púlpito"',
        "Presenting my research at the Latin America Unconventional Resources Technology Conference, Buenos Aires, Argentina, 2023.":
            "Apresentando minha pesquisa na Latin America Unconventional Resources Technology Conference, Buenos Aires, Argentina, 2023.",
        "From rocks to models": "Das rochas aos modelos",
        "I'm João Paulo Alves, a data scientist based in São Paulo. I studied geophysics at the University of São Paulo. Geophysicists infer what they can't see from indirect, noisy measurements: magnetic fields, gravity, seismic waves, well logs.":
            "Sou João Paulo Alves, cientista de dados em São Paulo. Estudei geofísica na Universidade de São Paulo. O trabalho do geofísico é inferir o que não se vê a partir de medidas indiretas e ruidosas: campos magnéticos, gravidade, ondas sísmicas, perfis de poço.",
        "As an undergraduate research assistant I preprocessed geophysical data, hunted for anomalies and ran the statistics to tell real patterns from noise. I still question the data before I trust a model.":
            "Na iniciação científica, pré-processei dados geofísicos, procurei anomalias e fiz as análises estatísticas para separar padrões reais de ruído. Até hoje questiono os dados antes de confiar em um modelo.",
        "For my Master's in Energy I mapped where the basalts of the Paraná Basin could store carbon dioxide, using machine learning to predict rock properties from sparse samples. In parallel, an MBA in Data Science and Analytics pushed me further into machine learning, with a thesis that narrowed the search for gold in the Tapajós Province of the Amazon.":
            "No mestrado em Energia, mapeei onde os basaltos da Bacia do Paraná poderiam armazenar dióxido de carbono, usando machine learning para prever propriedades das rochas a partir de amostras esparsas. Em paralelo, um MBA em Data Science e Analytics me levou mais fundo no machine learning, com um TCC que estreitou a busca por ouro na Província do Tapajós, na Amazônia.",
        "Recent work": "Trabalho recente",
        "Most recently I worked as a data analyst at Itaú Unibanco, Latin America's largest private bank. I built ETL pipelines in Python and SQL over millions of records, automated quality checks, and set up reporting on AWS with S3, Athena, Glue and QuickSight.":
            "Mais recentemente, trabalhei como analista de dados no Itaú Unibanco, o maior banco privado da América Latina. Construí pipelines de ETL em Python e SQL sobre milhões de registros, automatizei verificações de qualidade e montei relatórios na AWS com S3, Athena, Glue e QuickSight.",
        "In research and industry I've worked on the whole machine learning lifecycle, from exploratory analysis and hypothesis testing to predictive models such as XGBoost and Random Forest, with SHAP to explain their results. More recently I've also worked with generative AI.":
            "Na pesquisa e na indústria, trabalhei em todo o ciclo de vida do machine learning, da análise exploratória e dos testes de hipótese a modelos preditivos como XGBoost e Random Forest, com SHAP para explicar os resultados. Mais recentemente, também trabalhei com IA generativa.",
        "I like hard problems that are messy and a little ambiguous, the kind that need creativity as much as math. Explaining the result clearly matters to me as much as getting it right.":
            "Gosto de problemas difíceis, bagunçados e um pouco ambíguos, do tipo que exige tanta criatividade quanto matemática. Para mim, explicar bem o resultado importa tanto quanto acertá-lo.",
        "Timeline": "Trajetória",
        "BSc in Geophysics": "Bacharelado em Geofísica",
        "MSc in Energy and graduate research assistant": "Mestrado em Energia e bolsista de pesquisa",
        "Tools I use": "Ferramentas que uso",
        "<h3>Languages</h3>": "<h3>Linguagens</h3>",
        "<h3>Modeling</h3>": "<h3>Modelagem</h3>",
        "<h3>Data</h3>": "<h3>Dados</h3>",
        "<h3>Cloud and tooling</h3>": "<h3>Nuvem e ferramentas</h3>",
        "Activities and languages": "Atividades e idiomas",
        "I speak Portuguese natively and English at a full professional level.":
            "Português é minha língua nativa, e falo inglês com fluência profissional.",
        "At university I spent as much time outside the classroom as in it: I was president of IAG Júnior, the IAG/USP junior enterprise, and competed with the USP Mining Team at the International Mining Games in England and the USA, where we took two third places.":
            "Na faculdade, passei tanto tempo fora da sala de aula quanto dentro dela: fui presidente da IAG Júnior, a empresa júnior do IAG/USP, e competi com a Equipe de Mineração da USP nos International Mining Games na Inglaterra e nos EUA, onde conquistamos dois terceiros lugares.",
        "Say hello</a> or <a": "Diga olá</a> ou <a",
        "read my CV": "leia meu CV",
    },
    "portfolio.html": {
        "<title>Portfolio · João Alves</title>": "<title>Portfólio · João Alves</title>",
        "Data science projects by João Paulo Alves: machine learning, geoscience, NLP and SQL.":
            "Projetos de ciência de dados de João Paulo Alves: machine learning, geociências, NLP e SQL.",
        "<h1>Portfolio</h1>": "<h1>Portfólio</h1>",
        "Projects in geoscience, statistics, machine learning, NLP and SQL, with the code on GitHub.":
            "Projetos de geociências, estatística, machine learning, NLP e SQL, com o código no GitHub.",
        ">All projects<": ">Todos os projetos<",
        "Filter by topic": "Filtrar por tema",
        'data-filter="all" aria-pressed="true">All<': 'data-filter="all" aria-pressed="true">Todos<',
        ">Geoscience<": ">Geociências<",
        ">Tools<": ">Ferramentas<",
        ">9 projects<": ">9 projetos<",
        ">Energy &amp; finance<": ">Energia e finanças<",
        "A probabilistic valuation of the US$51bn Argentina LNG project: Vaca Muerta well data, decline curves, a cash flow under the RIGI tax regime and a 10,000-scenario Monte Carlo.":
            "Um valuation probabilístico do projeto Argentina LNG, de US$51 bi: dados de poços de Vaca Muerta, curvas de declínio, fluxo de caixa sob o regime tributário RIGI e um Monte Carlo com 10.000 cenários.",
        "Breakeven at <mark>US$7.7/MMBtu FOB</mark>, with a 78% chance of losing value if a glut holds LNG at US$8.":
            "Breakeven de <mark>US$7,7/MMBtu FOB</mark>, com 78% de chance de destruir valor se um excesso de oferta mantiver o GNL a US$8.",
        "<li>Decline curves</li>": "<li>Curvas de declínio</li>",
        "Gold prospectivity in the Tapajós Mineral Province": "Prospectividade de ouro na Província Mineral do Tapajós",
        "A classification model trained on geological and geophysical layers to predict where gold deposits are likely in the Brazilian Amazon. The method accounts for the imbalanced data, and SHAP explains the predictions.":
            "Um modelo de classificação treinado com camadas geológicas e geofísicas para prever onde é provável encontrar depósitos de ouro na Amazônia brasileira. O método leva em conta o desbalanceamento dos dados, e o SHAP explica as previsões.",
        "Shrank the area worth prospecting to <mark>12.4% of the original territory</mark>, with an MCC of 0.43.":
            "Reduziu a área a prospectar a <mark>12,4% do território original</mark>, com MCC de 0,43.",
        "News sentiment and PRIO3 stock returns": "Sentimento de notícias e retornos da ação PRIO3",
        "Ten years of oil-sector headlines (2015–2024) scraped and classified with FinBERT-PT-BR, then tested against PRIO3 price moves from day 0 to day 90 with event studies and Granger causality.":
            "Dez anos de manchetes do setor de petróleo (2015–2024) coletadas e classificadas com FinBERT-PT-BR, depois testadas contra os movimentos da PRIO3 do dia 0 ao dia 90 com estudos de evento e causalidade de Granger.",
        "Returns ran <mark>up to 30 percentage points higher</mark> after neutral or positive news.":
            "Os retornos foram <mark>até 30 pontos percentuais maiores</mark> após notícias neutras ou positivas.",
        "Machine learning for carbon storage in basalts": "Machine learning para armazenamento de carbono em basaltos",
        "Code behind my research paper “Application of machine learning methods to forecast petrophysical properties in basalts of the Serra Geral Group: implications for carbon storage”.":
            "Código do meu artigo de pesquisa “Application of machine learning methods to forecast petrophysical properties in basalts of the Serra Geral Group: implications for carbon storage”.",
        "Regression models (XGBoost, gradient boosting, random forest) reached <mark>R² up to 0.94</mark>, beating the empirical methods from the literature.":
            "Modelos de regressão (XGBoost, gradient boosting, random forest) chegaram a <mark>R² de até 0,94</mark>, superando os métodos empíricos da literatura.",
        "15 million Brazilian flights, 2000–2023": "15 milhões de voos no Brasil, 2000–2023",
        "A DuckDB and SQL analysis of 14.7 million flight legs across 23 years of Brazilian aviation, using window functions and CTEs to study traffic, schedules and delays.":
            "Uma análise com DuckDB e SQL de 14,7 milhões de trechos de voo ao longo de 23 anos da aviação brasileira, usando funções de janela e CTEs para estudar tráfego, horários e atrasos.",
        "Identified <mark>traffic peaks, hub airports and delay hotspots</mark> across airlines and routes.":
            "Identificou <mark>picos de tráfego, aeroportos-hub e pontos críticos de atraso</mark> entre companhias e rotas.",
        "Clustering magnetic lineaments in the Ponta Grossa Arc": "Agrupamento de lineamentos magnéticos no Arco de Ponta Grossa",
        "Groups magnetometric lineaments with Jenks natural breaks, then validates the clusters statistically with Kruskal–Wallis and Dunn's tests, box plots, QQ-plots and rose diagrams.":
            "Agrupa lineamentos magnetométricos com quebras naturais de Jenks e valida os grupos estatisticamente com os testes de Kruskal–Wallis e Dunn, box plots, gráficos QQ e diagramas de roseta.",
        "A geospatial clustering workflow <mark>validated against established structural geology</mark> (Riccomini, 1995).":
            "Um fluxo de agrupamento geoespacial <mark>validado pela geologia estrutural consolidada</mark> (Riccomini, 1995).",
        "Porosity and permeability in Paraná Basin basalts": "Porosidade e permeabilidade nos basaltos da Bacia do Paraná",
        "Cleans basalt core data and fits orthogonal-polynomial regression to model the porosity–permeability relationship, for screening carbon-storage reservoirs.":
            "Limpa dados de testemunhos de basalto e ajusta uma regressão com polinômios ortogonais para modelar a relação porosidade–permeabilidade, na triagem de reservatórios para armazenamento de carbono.",
        "A <mark>documented predictive notebook</mark> for reservoir screening.":
            "Um <mark>notebook preditivo documentado</mark> para triagem de reservatórios.",
        "Solving the SQL Murder Mystery": "Resolvendo o SQL Murder Mystery",
        "A step-by-step solution to the SQL Murder Mystery in Jupyter, using Python and SQLite to move from simple SELECTs to multi-table JOINs while following the evidence.":
            "Uma solução passo a passo do SQL Murder Mystery no Jupyter, usando Python e SQLite para ir de SELECTs simples a JOINs entre várias tabelas seguindo as pistas.",
        "A walkthrough of the SQL reasoning, <mark>written as detective work</mark>.":
            "Um passo a passo do raciocínio em SQL, <mark>escrito como trabalho de detetive</mark>.",
        "A lightweight Chrome extension with a customizable hub for opening your most-used sites without digging through bookmarks.":
            "Uma extensão leve do Chrome com um painel personalizável para abrir os sites que você mais usa sem garimpar os favoritos.",
        "A small JavaScript tool <mark>I built for my own daily use</mark>.":
            "Uma ferramenta pequena em JavaScript <mark>que criei para o meu dia a dia</mark>.",
        "More projects are on": "Mais projetos estão no",
        "my GitHub profile": "meu perfil do GitHub",
    },
    "publications.html": {
        "<title>Publications · João Alves</title>": "<title>Publicações · João Alves</title>",
        "Research papers and articles by João Paulo Alves: machine learning and carbon storage in basalts.":
            "Artigos científicos e textos de João Paulo Alves: machine learning e armazenamento de carbono em basaltos.",
        "<h1>Publications</h1>": "<h1>Publicações</h1>",
        "Research papers on machine learning and carbon storage, and articles about data science.":
            "Artigos científicos sobre machine learning e armazenamento de carbono, e textos sobre ciência de dados.",
        ">Research papers<": ">Artigos científicos<",
        ">Conference papers<": ">Trabalhos em congressos<",
        ">Articles on Medium<": ">Textos no Medium<",
        "EarthArXiv preprint, under peer review": "Preprint no EarthArXiv, em revisão por pares",
        "A favorability map for CO₂ storage in the Serra Geral basalts of western Santa Catarina, built with the Fuzzy Analytic Hierarchy Process from geological, geochemical and emission-source data. The <mark>northern and eastern areas came out most favorable</mark>, thanks to good porosity–permeability values and nearby CO₂ emitters.":
            "Um mapa de favorabilidade para armazenamento de CO₂ nos basaltos do Grupo Serra Geral no oeste de Santa Catarina, construído com o Fuzzy AHP a partir de dados geológicos, geoquímicos e de fontes emissoras. As <mark>áreas norte e leste foram as mais favoráveis</mark>, graças a bons valores de porosidade e permeabilidade e à proximidade de emissores de CO₂.",
        "XGBoost, gradient boosting and random forest trained on 28 well logs to forecast density, porosity and permeability in Paraná Basin basalts. The models <mark>clearly outperformed the empirical methods</mark> from the literature and point to the north of the Serra Geral Group, between 600 and 900 m, as the best place to store carbon.":
            "XGBoost, gradient boosting e random forest treinados com 28 perfis de poço para prever densidade, porosidade e permeabilidade nos basaltos da Bacia do Paraná. Os modelos <mark>superaram com folga os métodos empíricos</mark> da literatura e apontam o norte do Grupo Serra Geral, entre 600 e 900 m, como o melhor lugar para armazenar carbono.",
        "Read the preprint": "Ler o preprint",
        "Read the paper": "Ler o artigo",
        "Follow me on Medium": "Siga-me no Medium",
        '<span class="mono">Dec 2024</span>': '<span class="mono">dez 2024</span>',
        '<span class="mono">Oct 2024</span>': '<span class="mono">out 2024</span>',
        '<span class="mono">Dec 2023</span>': '<span class="mono">dez 2023</span>',
        "Proceedings of the PRH-ANP National Meeting 2024, pp. 42–43 · <span class=\"nowrap\">ISBN 978-65-272-0683-5</span> · in Portuguese": "Anais do Encontro Nacional do PRH-ANP 2024, pp. 42–43 · <span class=\"nowrap\">ISBN 978-65-272-0683-5</span> · em português",
        "Proceedings of the 13th Brazilian Congress on Energy Planning, pp. 994–1005 · <span class=\"nowrap\">ISBN 978-65-992540-1-7</span> · in Portuguese": "Anais do XIII Congresso Brasileiro de Planejamento Energético, pp. 994–1005 · <span class=\"nowrap\">ISBN 978-65-992540-1-7</span> · em português",
        "Proceedings of the IX Brazilian Symposium on Geophysics (SimBGf), Curitiba · <span class=\"nowrap\">ISSN 2179-0965</span>": "Anais do IX Simpósio Brasileiro de Geofísica (SimBGf), Curitiba · <span class=\"nowrap\">ISSN 2179-0965</span>",
        "Geophysical and geological data in the assessment of hydraulic fracturing for shale gas in the Paraná Basin": "Dados geofísicos e geológicos na avaliação do fraturamento hidráulico para gás de folhelho na Bacia do Paraná",
        "My first articles are on the way: practical write-ups of the projects in my": "Meus primeiros textos estão a caminho: relatos práticos dos projetos do meu",
        '>portfolio</a>. Until then, you can follow my research on': '>portfólio</a>. Enquanto isso, acompanhe minha pesquisa no',
    },
    "cv.html": {
        "Curriculum vitae of João Paulo Alves, data scientist.": "Currículo de João Paulo Alves, cientista de dados.",
        "<h1>Curriculum vitae</h1>": "<h1>Currículo</h1>",
        "My experience, education and skills.": "Minha experiência, formação e competências.",
        "Download a copy": "Baixe uma cópia",
        '../CV_JoaoPauloAlves_English.pdf" download="JoaoPauloAlves_CV_Industry_EN.pdf"><strong>Industry CV</strong><span>For corporate roles: experience, projects and skills on one page.</span>':
            '../CV_JoaoPauloAlves.pdf" download="JoaoPauloAlves_CV_Corporativo_PT.pdf"><strong>CV corporativo</strong><span>Para vagas no mercado: experiência, projetos e competências em uma página.</span>',
        "<strong>Academic CV</strong><span>The extended version, with research projects, fellowships, teaching and publications.</span>":
            "<strong>CV acadêmico</strong><span>A versão estendida, com projetos de pesquisa, bolsas, docência e publicações. Por enquanto, só em inglês.</span>",
        "</svg>4 pages</em>": "</svg>4 páginas, em inglês</em>",
        "</svg>1 page</em>": "</svg>1 página</em>",
        "Institute of Astronomy, Geophysics and Atmospheric Sciences (IAG/USP)": "Instituto de Astronomia, Geofísica e Ciências Atmosféricas (IAG/USP)",
        "Characterized sedimentary basins (Chaco and Paraná) with the natural H/V spectral ratio method on seismographic noise, using Geopsy.":
            "Caracterizei bacias sedimentares (Chaco e Paraná) pelo método da razão espectral H/V do ruído em estações sismográficas, usando o Geopsy.",
        "Wrote processing scripts in C and Shell.": "Escrevi scripts de processamento em C e Shell.",
        ">Fellowships<": ">Bolsas<",
        "Full scholarship, MBA in Data Science and Analytics": "Bolsa integral, MBA em Data Science e Analytics",
        ">Graduate research fellowship<": ">Bolsa de pesquisa (pós-graduação)<",
        ">Undergraduate research fellowship<": ">Bolsa de iniciação científica<",
        "ANP Human Resources Program, PRH 33.1 (IEE/USP)": "Programa de Recursos Humanos da ANP, PRH 33.1 (IEE/USP)",
        ">Undergraduate teaching assistantship<": ">Monitoria<",
        "University of São Paulo Support Foundation (FUSP)": "Fundação de Apoio à Universidade de São Paulo (FUSP)",
        "Teaching assistant for Earth and Universe Physics Laboratory: prepared worksheets and helped run astronomy, geophysics and atmospheric-science experiments.":
            "Monitor da disciplina Laboratório de Física da Terra e do Universo: preparei roteiros e ajudei em experimentos de astronomia, geofísica e ciências atmosféricas.",
        "Talks and posters": "Palestras e pôsteres",
        "Favorability map for carbon storage in basaltic rocks of the Paraná Basin": "Mapa de favorabilidade para estocagem de carbono em rochas basálticas da Bacia do Paraná",
        "Talk · PRH-ANP National Meeting, Belo Horizonte": "Palestra · Encontro Nacional do PRH-ANP, Belo Horizonte",
        "Favorability maps for carbon storage and fixation in basaltic rocks of the Paraná Basin":
            "Mapas de favorabilidade para estocagem e fixação de carbono em rochas basálticas da Bacia do Paraná",
        "Poster · USP PRH-ANP 33.1 Meeting, Institute of Energy and Environment (IEE/USP), São Paulo":
            "Pôster · Encontro USP PRH-ANP 33.1, Instituto de Energia e Ambiente (IEE/USP), São Paulo",
        "Integrated analysis for carbon capture and storage in basaltic rocks of the Paraná Basin": "Análise integrada para captura e armazenamento de carbono em rochas basálticas da Bacia do Paraná",
        "Talk and poster · SPE/AAPG/SEG Latin America Unconventional Resources Technology Conference, Buenos Aires": "Palestra e pôster · SPE/AAPG/SEG Latin America Unconventional Resources Technology Conference, Buenos Aires",
        "Geophysical and geological data in the assessment of hydraulic fracturing for shale gas in the Paraná Basin": "Dados geofísicos e geológicos na avaliação do fraturamento hidráulico para gás de folhelho na Bacia do Paraná",
        "Poster · IX Brazilian Symposium on Geophysics, Curitiba": "Pôster · IX Simpósio Brasileiro de Geofísica, Curitiba",
        "Contribution of geophysical and geological data to the expansion of the gas sector in Paraná": "Contribuição de dados geofísicos e geológicos para a expansão do setor de gás no Paraná",
        "Talk · XIII Brazilian Congress on Energy Planning, Itajubá": "Palestra · XIII Congresso Brasileiro de Planejamento Energético, Itajubá",
        "Full papers are listed on the": "Os artigos completos estão na página",
        'publications.html">Publications</a> page.': 'publications.html">Publicações</a>.',
        "Leadership and activities": "Liderança e atividades",
        "Student team, International Mining Games": "Equipe estudantil, International Mining Games",
        "Junior enterprise, IAG/USP": "Empresa júnior do IAG/USP",
        "Competed at the 41st International Mining Games in Reno, USA (2019), placing 3rd in Swede Saw (coed).":
            "Competi no 41º International Mining Games em Reno, EUA (2019), com 3º lugar em Swede Saw (misto).",
        "Competed at the 40th International Mining Games in Camborne, England (2018), placing 3rd in Surveying (coed).":
            "Competi no 40º International Mining Games em Camborne, Inglaterra (2018), com 3º lugar em Surveying (misto).",
        "<strong>Marketing director</strong>": "<strong>Diretor de marketing</strong>",
        "<strong>President</strong>": "<strong>Presidente</strong>",
        "<strong>Administrative director</strong>": "<strong>Diretor administrativo</strong>",
        "<strong>Team member</strong>": "<strong>Membro efetivo</strong>",
        "<strong>Geophysicist</strong>": "<strong>Geofísico</strong>",
        "Licenses and certifications": "Licenças e certificados",
        "Python, geospatial data, data analysis and scientific writing.": "Python, dados geoespaciais, análise de dados e redação científica.",
        "Exploratory data analysis and data-driven decision making.": "Análise exploratória de dados e tomada de decisão orientada por dados.",
        "Data literacy and data-driven decision making.": "Letramento em dados e tomada de decisão orientada por dados.",
        "Geophysics and seismic imaging.": "Geofísica e imageamento sísmico.",
        "GIS, QGIS and geospatial data analysis.": "SIG, QGIS e análise de dados geoespaciais.",
        "Problem solving and design thinking.": "Resolução de problemas e design thinking.",
        "Excel, VBA, macros and data analysis.": "Excel, VBA, macros e análise de dados.",
        "Geophysics and seismology.": "Geofísica e sismologia.",
        "Recognized Reviewer, ": "Revisor reconhecido, ",
        "Design Thinking Workshop": "Workshop de Design Thinking",
        "Introduction to QGIS": "Introdução ao QGIS",
        "Introduction to Seismology": "Introdução à Sismologia",
        "Excel with VBA Programming": "Excel com Programação em VBA",
        "Project director": "Diretor de projetos",
        "USP Mining Team": "Equipe de Mineração da USP",
        "Led sponsorship prospecting and marketing plans.": "Liderei a prospecção de patrocínios e os planos de marketing.",
        "Led the team's market planning and rebrand.": "Liderei o planejamento de mercado e a renovação da marca da equipe.",
        "Grew sponsorship by 20% and launched 2 new products.": "Aumentei os patrocínios em 20% e lancei 2 novos produtos.",
        "Represented the company externally, building partnerships and leading strategic and financial planning.":
            "Representei a empresa externamente, fechando parcerias e liderando o planejamento estratégico e financeiro.",
        "Led the company to an award for innovative projects.": "Levei a empresa a conquistar um prêmio por projetos inovadores.",
        "Prepared financial statements and legal and administrative reports.": "Elaborei demonstrações financeiras e relatórios jurídicos e administrativos.",
        "Led client negotiations, closing long-term partnerships.": "Liderei negociações com clientes, fechando parcerias de longo prazo.",
        "Raised sponsorship and managed logistics for national and international competitions.":
            "Captei patrocínios e cuidei da logística das competições nacionais e internacionais.",
        "Acquired and processed vertical electrical sounding and electromagnetic data, including fieldwork.":
            "Adquiri e processei dados de sondagem elétrica vertical e eletromagnéticos, incluindo trabalhos de campo.",
        "Supported administrative routines and product development with the Business Model Canvas and SWOT analysis.":
            "Apoiei rotinas administrativas e o desenvolvimento de produtos com o Business Model Canvas e a análise SWOT.",
        "Rotated through departments and represented the company at events.": "Passei por job rotation entre departamentos e representei a empresa em eventos.",
        "Part of the Itaú Unibanco Academic Program, on the data team for payroll-deductible loans (Crédito Consignado).":
            "Participei do Programa Acadêmicos do Itaú Unibanco, na equipe de Dados do Crédito Consignado.",
        "Researched favorability mapping for CO₂ storage in the basalts of Santa Catarina.":
            "Pesquisei o mapeamento de favorabilidade para armazenamento de CO₂ nos basaltos de Santa Catarina.",
        "Processed and interpreted sonic well logs to assess subsurface conditions for geological storage.":
            "Processei e interpretei perfis sônicos de poços para avaliar as condições de subsuperfície para armazenamento geológico.",
        "Integrated government datasets in GIS to improve spatial assessments.":
            "Integrei bases de dados governamentais em SIG para aprimorar as avaliações espaciais.",
        "Processed and interpreted gravity, magnetic, seismological and well data to assess shale gas potential in the Paraná Basin.":
            "Processei e interpretei dados gravimétricos, magnetométricos, sismológicos e de poços para avaliar o potencial de gás de folhelho na Bacia do Paraná.",
        "Built geostatistical models and analyses to improve subsurface characterization.":
            "Desenvolvi modelos e análises geoestatísticas para melhorar a caracterização da subsuperfície.",
        "Analyzed how sediment thickness affects crustal interpretation with receiver functions.":
            "Analisei o impacto da espessura dos sedimentos na interpretação crustal com o método da função do receptor.",
        "Awarded a FUSP research fellowship for this work.": "Recebi uma bolsa de pesquisa da FUSP por este trabalho.",
        '<th scope="row">Geoscience and GIS</th>': '<th scope="row">Geociências e SIG</th>',
        "Led teams with agile methods, growing revenue 4×.": "Liderei equipes com métodos ágeis, quadruplicando o faturamento.",
        "Managed client relationships to an NPS of 60 and grew the number of projects 5×.":
            "Gerenciei o relacionamento com clientes até um NPS de 60 e multipliquei por 5 o número de projetos.",
        "<h3>Volunteer</h3>": "<h3>Voluntário</h3>",
        "Food fundraising on National Food Collection Day.": "Arrecadação de alimentos no Dia Nacional de Coleta de Alimentos.",
        "GPU Computing with OpenACC (20 h)": "Computação em GPU com OpenACC (20 h)",
        "Performance evaluation, code optimization, kernel parametrization and image classification.":
            "Avaliação de desempenho, otimização de código, parametrização de kernels e classificação de imagens.",
        "Leadership in Practice (20 h)": "Liderança na Prática (20 h)",
        "Estudar Foundation": "Fundação Estudar",
        "Leadership development, effective communication and strategic management.": "Desenvolvimento de liderança, comunicação eficaz e gestão estratégica.",
        "Training for Startup Development (32 h)": "Formação para Desenvolvimento de Startups (32 h)",
        "Entrepreneurship Center of USP (NEU USP)": "Núcleo de Empreendedorismo da USP (NEU USP)",
        "Business models, product development, MVP validation and design thinking.": "Modelos de negócio, desenvolvimento de produto, validação de MVP e design thinking.",
        "Python as a Numerical Tool in Earth Sciences (20 h)": "Python como Ferramenta Numérica em Ciências da Terra (20 h)",
        "Python, object-oriented programming, NumPy, Pandas and Matplotlib.": "Python, programação orientada a objetos, NumPy, Pandas e Matplotlib.",
        "IAG, University of São Paulo": "IAG, Universidade de São Paulo",
        "ESALQ, University of São Paulo": "ESALQ, Universidade de São Paulo",
        ">Experience<": ">Experiência<",
        "Developed ETL pipelines in Python and SQL to process millions of records, delivering key insights for business decisions.":
            "Desenvolvi pipelines de ETL em Python e SQL para processar milhões de registros, gerando insights-chave para decisões de negócio.",
        "Mapped data pipelines to find bottlenecks and implemented automated quality assurance routines.":
            "Mapeei pipelines de dados para encontrar gargalos e implementei rotinas automatizadas de garantia de qualidade.",
        "Built automated reporting pipelines on AWS with S3, Athena, Glue and QuickSight.":
            "Construí pipelines automatizados de relatórios na AWS com S3, Athena, Glue e QuickSight.",
        "ANP PRH 33.1, Institute of Energy and Environment (IEE/USP)": "ANP PRH 33.1, Instituto de Energia e Ambiente (IEE/USP)",
        "Developed and applied machine learning algorithms to predict rock physical properties.":
            "Desenvolvi e apliquei algoritmos de machine learning para prever propriedades físicas de rochas.",
        "Structured a GitHub repository for research reproducibility, including analysis, documentation and dependencies.":
            "Estruturei um repositório no GitHub para a reprodutibilidade da pesquisa, com análises, documentação e dependências.",
        "Presented research results at national and international conferences.":
            "Apresentei resultados de pesquisa em congressos nacionais e internacionais.",
        "Preprocessed and explored geophysical data to identify anomalies and patterns of interest.":
            "Pré-processei e explorei dados geofísicos para identificar anomalias e padrões de interesse.",
        "Ran descriptive statistics and hypothesis tests to compare data distributions, including normality and non-parametric tests.":
            "Fiz estatística descritiva e testes de hipótese para comparar distribuições, incluindo testes de normalidade e não paramétricos.",
        "Thesis: A machine learning approach for gold prospecting in the Tapajós Province.":
            "TCC: Uma abordagem de machine learning para prospecção de ouro na Província do Tapajós.",
        "Master of Science in Energy": "Mestrado em Energia",
        "Thesis: Favorability mapping for carbon storage in basaltic rocks of the Paraná Basin.":
            "Dissertação: Mapeamento de favorabilidade para armazenamento de carbono em rochas basálticas da Bacia do Paraná.",
        "Bachelor of Science in Geophysics": "Bacharelado em Geofísica",
        "Thesis: Integration of geophysical data for shale gas assessment in the Paraná Basin.":
            "TCC: Integração de dados geofísicos para avaliação de gás de folhelho na Bacia do Paraná.",
        "Programming, machine learning, AWS, EDA, CRISP-DM, clustering, regression and classification.":
            "Programação, machine learning, AWS, EDA, CRISP-DM, clusterização, regressão e classificação.",
        "Excel tools, business case resolution, basics of macros and VBA.":
            "Ferramentas do Excel, resolução de cases de negócio, noções de macros e VBA.",
        ">Skills<": ">Competências<",
        '<th scope="row">Programming</th>': '<th scope="row">Programação</th>',
        '<th scope="row">Libraries</th>': '<th scope="row">Bibliotecas</th>',
        '<th scope="row">Technologies</th>': '<th scope="row">Tecnologias</th>',
        '<th scope="row">Languages</th>': '<th scope="row">Idiomas</th>',
        "Git and GitHub": "Git e GitHub",
        "Power BI (basic DAX)": "Power BI (DAX básico)",
        "Portuguese (native), English (full professional)": "Português (nativo), inglês (fluência profissional)",
    },
    "contact.html": {
        "<title>Contact · João Alves</title>": "<title>Contato · João Alves</title>",
        "Get in touch with João Paulo Alves, data scientist in São Paulo.":
            "Entre em contato com João Paulo Alves, cientista de dados em São Paulo.",
        "<h1>Contact</h1>": "<h1>Contato</h1>",
        "Write to me about a role, a project or a question on one of my articles.":
            "Escreva para mim sobre uma vaga, um projeto ou uma dúvida sobre um dos meus artigos.",
        "Copy business email": "Copiar e-mail profissional",
        "Copy academic email": "Copiar e-mail acadêmico",
        "Business and industry": "Mercado e empresas",
        "Academic and research": "Academia e pesquisa",
        "Publications and citations": "Publicações e citações",
        "Brazilian academic CV (CNPq)": "Currículo acadêmico (CNPq)",
    },
}

DETECT_EN = re.compile(r'<script>\(function\(\)\{try\{var p=localStorage\.getItem\("lang"\).*?</script>\n', re.S)
DETECT_PT = ('<script>(function(){try{if(localStorage.getItem("lang")==="en"){var f=location.pathname.split("/").pop()||"index.html";'
             'location.replace("../"+f+location.hash);}}catch(e){}document.documentElement.classList.add("js");})();</script>\n')


MONTHS_PT = dict(zip("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(),
                     "jan fev mar abr mai jun jul ago set out nov dez".split()))
MONTH = re.compile(r"\b(?:" + "|".join(MONTHS_PT) + r")\b")
DATE_LABEL = re.compile(r'<span class="mono">[^<]*</span>')


def build(name):
    s = (ROOT / name).read_text(encoding="utf-8")
    s = s.replace('<html lang="en">', '<html lang="pt-BR">', 1)
    s = DETECT_EN.sub(lambda m: DETECT_PT, s, count=1)
    s = s.replace(f'<link rel="alternate" hreflang="en" href="{name}">', f'<link rel="alternate" hreflang="en" href="../{name}">')
    s = s.replace(f'<link rel="alternate" hreflang="pt-BR" href="pt/{name}">', f'<link rel="alternate" hreflang="pt-BR" href="{name}">')
    # language switch
    s = s.replace(f'<a href="{name}" aria-current="true" data-lang="en">',
                  f'<a href="../{name}" hreflang="en" lang="en" data-lang="en" aria-label="English">')
    s = s.replace(f'<a href="pt/{name}" hreflang="pt-BR" lang="pt-BR" data-lang="pt" aria-label="Português (Brasil)">',
                  f'<a href="{name}" aria-current="true" data-lang="pt">')
    # shared assets live one level up
    for attr in ("href", "src"):
        for folder in ("css/", "js/", "assets/", "CV_"):
            s = s.replace(f'{attr}="{folder}', f'{attr}="../{folder}')
    table = {**COMMON, **PER_PAGE.get(name, {})}
    for en in sorted(table, key=len, reverse=True):
        s = s.replace(en, table[en])
    s = DATE_LABEL.sub(lambda m: MONTH.sub(lambda w: MONTHS_PT[w.group()], m.group()), s)
    out = ROOT / "pt" / name
    out.parent.mkdir(exist_ok=True)
    out.write_text(s, encoding="utf-8", newline="\n")
    return s


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.items = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "svg"):
            self.skip += 1
        for k, v in attrs:
            if k in ("alt", "aria-label", "content") and v and v.strip():
                self.items.append(v.strip())

    def handle_endtag(self, tag):
        if tag in ("script", "style", "svg"):
            self.skip -= 1

    def handle_data(self, d):
        if not self.skip and d.strip():
            self.items.append(d.strip())


def texts(html):
    p = Text()
    p.feed(html)
    return p.items


if __name__ == "__main__":
    for name in PAGES:
        pt = build(name)
        en_texts = set(texts((ROOT / name).read_text(encoding="utf-8")))
        left = [t for t in texts(pt) if t in en_texts and re.search(r"[a-z]{3,}", t)]
        print(f"pt/{name}: untranslated candidates -> {left}")
