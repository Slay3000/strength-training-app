import { render, screen, fireEvent } from '@testing-library/react'
import WorkoutFormRow from '../WorkoutFormRow'

describe('WorkoutFormRow Component', () => {
    test('renders Use Last chip when stats.last is available and fills fields on click', () => {
        const onChangeField = jest.fn()
        const stats = {
            last: { reps: 8, weight: 80 },
            max: { reps: 10, weight: 90 },
            delta: 5,
        }

        render(
            <WorkoutFormRow
                row={{ exerciseId: 'ex-1', reps: '', weight: '' }}
                searchTerm="Bench Press"
                onSearchTermChange={jest.fn()}
                isDropdownOpen={false}
                onToggleDropdown={jest.fn()}
                filteredDropdown={[]}
                onSelectExercise={jest.fn()}
                onChangeField={onChangeField}
                onRemoveRow={jest.fn()}
                canRemove={false}
                stats={stats}
            />,
        )

        const useLastBtn = screen.getByText(/Use Last/i)
        expect(useLastBtn).toBeInTheDocument()

        fireEvent.click(useLastBtn)
        expect(onChangeField).toHaveBeenCalledWith('reps', '8')
        expect(onChangeField).toHaveBeenCalledWith('weight', '80')
    })

    test('stepper buttons adjust reps and weight accurately', () => {
        const onChangeField = jest.fn()

        render(
            <WorkoutFormRow
                row={{ exerciseId: 'ex-1', reps: '10', weight: '80' }}
                searchTerm="Squat"
                onSearchTermChange={jest.fn()}
                isDropdownOpen={false}
                onToggleDropdown={jest.fn()}
                filteredDropdown={[]}
                onSelectExercise={jest.fn()}
                onChangeField={onChangeField}
                onRemoveRow={jest.fn()}
                canRemove={false}
                stats={{ last: null }}
            />,
        )

        // Click +1 rep
        fireEvent.click(screen.getByText('+1'))
        expect(onChangeField).toHaveBeenCalledWith('reps', '11')

        // Click +2.5 weight
        fireEvent.click(screen.getByText('+2.5'))
        expect(onChangeField).toHaveBeenCalledWith('weight', '82.5')

        // Click +5 weight
        fireEvent.click(screen.getByText('+5'))
        expect(onChangeField).toHaveBeenCalledWith('weight', '85')
    })

    test('clear exercise button resets searchTerm and exerciseId and opens dropdown', () => {
        const onSearchTermChange = jest.fn()
        const onChangeField = jest.fn()
        const onToggleDropdown = jest.fn()

        render(
            <WorkoutFormRow
                row={{ exerciseId: 'ex-1', reps: '10', weight: '80' }}
                searchTerm="Bench Press"
                onSearchTermChange={onSearchTermChange}
                isDropdownOpen={false}
                onToggleDropdown={onToggleDropdown}
                filteredDropdown={[]}
                onSelectExercise={jest.fn()}
                onChangeField={onChangeField}
                onRemoveRow={jest.fn()}
                canRemove={false}
                stats={{ last: null }}
            />,
        )

        fireEvent.click(screen.getByRole('button', { name: /Clear exercise/i }))
        expect(onSearchTermChange).toHaveBeenCalledWith('')
        expect(onChangeField).toHaveBeenCalledWith('exerciseId', '')
        expect(onToggleDropdown).toHaveBeenCalledWith(true)
    })

    test('renders live PR preview and reps-to-beat hint when history stats exist', () => {
        const stats = {
            last: { reps: 8, weight: 80 },
            max: { reps: 10, weight: 90 },
            bestWeight: 90,
            bestE1RM: 120,
        }

        const { rerender } = render(
            <WorkoutFormRow
                row={{ exerciseId: 'ex-1', reps: '5', weight: '80' }}
                searchTerm="Bench Press"
                onSearchTermChange={jest.fn()}
                isDropdownOpen={false}
                onToggleDropdown={jest.fn()}
                filteredDropdown={[]}
                onSelectExercise={jest.fn()}
                onChangeField={jest.fn()}
                onRemoveRow={jest.fn()}
                canRemove={false}
                stats={stats}
            />,
        )

        expect(screen.getByText(/Est\. 1RM:/i)).toBeInTheDocument()
        expect(screen.getByText('93 kg')).toBeInTheDocument()
        expect(screen.getByText(/for 1RM PR/i)).toBeInTheDocument()

        rerender(
            <WorkoutFormRow
                row={{ exerciseId: 'ex-1', reps: '5', weight: '95' }}
                searchTerm="Bench Press"
                onSearchTermChange={jest.fn()}
                isDropdownOpen={false}
                onToggleDropdown={jest.fn()}
                filteredDropdown={[]}
                onSelectExercise={jest.fn()}
                onChangeField={jest.fn()}
                onRemoveRow={jest.fn()}
                canRemove={false}
                stats={stats}
            />,
        )

        expect(screen.getByText(/New Weight PR \(\+5 kg\)/i)).toBeInTheDocument()
    })
})

