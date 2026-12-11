import Flow from '../components/Flow';
import PlaceMap from '../components/PlaceMap';
import { guides } from '../lib/data';

export default function BigPicture() {
  return (
    <>
      <h1>코드가 지나가는 4개의 장소</h1>
      <p className="lead">
        Git이 헷갈리는 이유는 대부분 "지금 내 코드가 어디 있는지" 모르기 때문이에요. 조별과제 보고서로 생각해 봐요.
      </p>
      <PlaceMap />
      <p className="note">
        반대로 공유 드라이브의 최신본을 받아 올 땐 <code>git pull</code>을 써요.
      </p>
      <table>
        <thead>
          <tr>
            <th>장소</th>
            <th>정식 이름</th>
            <th>조별과제로 치면</th>
            <th>들어가는 방법</th>
          </tr>
        </thead>
        <tbody>
          {guides.places.map((p) => (
            <tr key={p.id}>
              <th>{p.name}</th>
              <td>{p.en}</td>
              <td>{p.analogy}</td>
              <td>
                <code>{p.command}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>한 줄로 외우기</h2>
      <Flow
        label="코드를 올리는 순서"
        items={['**고치고** (작업 폴더)', '**고르고** (`git add`)', '**저장하고** (`git commit`)', '**올린다** (`git push`)']}
      />
      <a className="btn" href="#/compare">
        헷갈리는 용어 비교하기
      </a>
    </>
  );
}
